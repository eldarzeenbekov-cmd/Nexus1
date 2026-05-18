"use client";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { Channel, Profile, Topic } from "@/types";

export function useChannels(userId: string | null) {
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading]   = useState(false);

  const fetchChannels = useCallback(async () => {
    if (!userId) return;
    setLoading(true);

    // Get all channel IDs the user is a member of
    const { data: memberships } = await supabase
      .from("channel_members")
      .select("channel_id")
      .eq("user_id", userId);

    if (!memberships?.length) { setLoading(false); return; }

    const ids = memberships.map(m => m.channel_id);

    const { data: rawChannels } = await supabase
      .from("channels")
      .select("*")
      .in("id", ids);

    if (!rawChannels) { setLoading(false); return; }

    // For each channel fetch members + last message + topics
    const enriched: Channel[] = await Promise.all(rawChannels.map(async (ch) => {
      const [membersRes, lastMsgRes, topicsRes] = await Promise.all([
        supabase
          .from("channel_members")
          .select("*, user:profiles!user_id(*)")
          .eq("channel_id", ch.id),
        supabase
          .from("messages")
          .select("*, sender:profiles!sender_id(*)")
          .eq("channel_id", ch.id)
          .is("topic_id", null)
          .order("created_at", { ascending: false })
          .limit(1),
        ch.type === "supergroup"
          ? supabase.from("topics").select("*").eq("channel_id", ch.id).order("created_at")
          : Promise.resolve({ data: [] }),
      ]);

      const members = (membersRes.data ?? []).map((m: any) => m.user as Profile);
      const partner = ch.type === "dm"
        ? members.find((m: Profile) => m.id !== userId)
        : undefined;

      return {
        ...ch,
        members,
        partner,
        last_message: lastMsgRes.data?.[0] ?? null,
        topics: (topicsRes.data ?? []) as Topic[],
        name: ch.type === "dm" ? partner?.full_name ?? ch.name : ch.name,
      } as Channel;
    }));

    // Sort by last message time
    enriched.sort((a, b) => {
      const ta = a.last_message?.created_at ?? a.created_at;
      const tb = b.last_message?.created_at ?? b.created_at;
      return tb.localeCompare(ta);
    });

    setChannels(enriched);
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchChannels(); }, [fetchChannels]);

  // Realtime: listen for new messages to update last_message + re-sort
  useEffect(() => {
    if (!userId) return;
    const sub = supabase
      .channel("channel_updates")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        fetchChannels();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "channel_members" }, (p) => {
        if (p.new.user_id === userId) fetchChannels();
      })
      .subscribe();
    return () => { sub.unsubscribe(); };
  }, [userId, fetchChannels]);

  // ── Create DM ─────────────────────────────────────────────────────────────
  const createDm = useCallback(async (currentUserId: string, otherUserId: string) => {
    // Check if DM already exists
    const { data: myDms } = await supabase
      .from("channel_members").select("channel_id").eq("user_id", currentUserId);
    const myIds = (myDms ?? []).map(m => m.channel_id);

    if (myIds.length) {
      const { data: shared } = await supabase
        .from("channel_members")
        .select("channel_id, channel:channels!channel_id(type)")
        .eq("user_id", otherUserId)
        .in("channel_id", myIds);
      const existing = shared?.find((m: any) => m.channel?.type === "dm");
      if (existing) return existing.channel_id;
    }

    const { data: ch } = await supabase
      .from("channels").insert({ type: "dm", created_by: currentUserId }).select().single();
    if (!ch) return null;
    await supabase.from("channel_members").insert([
      { channel_id: ch.id, user_id: currentUserId, role: "member" },
      { channel_id: ch.id, user_id: otherUserId,   role: "member" },
    ]);
    await fetchChannels();
    return ch.id;
  }, [fetchChannels]);

  // ── Create Group / Supergroup ─────────────────────────────────────────────
  const createGroup = useCallback(async (
    creatorId: string,
    type: "group" | "supergroup",
    name: string,
    description: string,
    avatar: string,
    memberIds: string[],
    topics?: { name: string; icon: string }[]
  ) => {
    const { data: ch } = await supabase
      .from("channels")
      .insert({ type, name, description, avatar, created_by: creatorId })
      .select().single();
    if (!ch) return null;

    const allMembers = Array.from(new Set([creatorId, ...memberIds]));
    await supabase.from("channel_members").insert(
      allMembers.map(uid => ({
        channel_id: ch.id,
        user_id: uid,
        role: uid === creatorId ? "admin" : "member",
      }))
    );

    if (type === "supergroup" && topics?.length) {
      await supabase.from("topics").insert(
        topics.map(t => ({ channel_id: ch.id, name: t.name, icon: t.icon }))
      );
    }

    await fetchChannels();
    return ch.id;
  }, [fetchChannels]);

  return { channels, loading, fetchChannels, createDm, createGroup };
}
