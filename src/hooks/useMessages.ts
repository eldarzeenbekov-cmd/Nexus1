"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import type { Message } from "@/types";

export function useMessages(channelId: string | null, topicId: string | null = null) {
  const [messages, setMessages]   = useState<Message[]>([]);
  const [loading, setLoading]     = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const fetchMessages = useCallback(async () => {
    if (!channelId) return;
    setLoading(true);
    let q = supabase
      .from("messages")
      .select(`*, sender:profiles!sender_id(*), reactions(*, user:profiles!user_id(*))`)
      .eq("channel_id", channelId)
      .order("created_at", { ascending: true })
      .limit(100);
    if (topicId) q = q.eq("topic_id", topicId);
    else q = q.is("topic_id", null);
    const { data } = await q;
    if (data) setMessages(data as Message[]);
    setLoading(false);
  }, [channelId, topicId]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Realtime subscription
  useEffect(() => {
    if (!channelId) return;
    // Unsubscribe previous
    channelRef.current?.unsubscribe();

    const filter = topicId
      ? `channel_id=eq.${channelId}&topic_id=eq.${topicId}`
      : `channel_id=eq.${channelId}`;

    channelRef.current = supabase
      .channel(`messages:${channelId}:${topicId ?? "main"}`)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter,
      }, async (payload) => {
        // Fetch full message with relations
        const { data } = await supabase
          .from("messages")
          .select(`*, sender:profiles!sender_id(*), reactions(*, user:profiles!user_id(*))`)
          .eq("id", payload.new.id)
          .single();
        if (data) setMessages(prev => {
          if (prev.find(m => m.id === data.id)) return prev;
          return [...prev, data as Message];
        });
      })
      .on("postgres_changes", {
        event: "DELETE",
        schema: "public",
        table: "messages",
        filter,
      }, (payload) => {
        setMessages(prev => prev.filter(m => m.id !== payload.old.id));
      })
      .subscribe();

    return () => { channelRef.current?.unsubscribe(); };
  }, [channelId, topicId]);

  const sendMessage = useCallback(async (
    senderId: string,
    payload: Partial<Message>
  ) => {
    if (!channelId) return;
    await supabase.from("messages").insert({
      channel_id: channelId,
      topic_id: topicId ?? null,
      sender_id: senderId,
      type: payload.type ?? "text",
      content: payload.content ?? "",
      file_url: payload.file_url ?? null,
      file_name: payload.file_name ?? null,
      file_size: payload.file_size ?? null,
      file_type: payload.file_type ?? null,
      audio_url: payload.audio_url ?? null,
      duration: payload.duration ?? null,
      reply_to: payload.reply_to ?? null,
    });
  }, [channelId, topicId]);

  const deleteMessage = useCallback(async (messageId: string) => {
    await supabase.from("messages").delete().eq("id", messageId);
  }, []);

  const toggleReaction = useCallback(async (
    messageId: string, userId: string, emoji: string
  ) => {
    const { data: existing } = await supabase
      .from("reactions")
      .select("id")
      .eq("message_id", messageId)
      .eq("user_id", userId)
      .eq("emoji", emoji)
      .single();

    if (existing) {
      await supabase.from("reactions").delete().eq("id", existing.id);
    } else {
      await supabase.from("reactions").insert({ message_id: messageId, user_id: userId, emoji });
    }
    // Refresh reactions for this message
    const { data: updated } = await supabase
      .from("messages")
      .select(`*, sender:profiles!sender_id(*), reactions(*, user:profiles!user_id(*))`)
      .eq("id", messageId).single();
    if (updated) {
      setMessages(prev => prev.map(m => m.id === messageId ? updated as Message : m));
    }
  }, []);

  return { messages, loading, sendMessage, deleteMessage, toggleReaction, refetch: fetchMessages };
}
