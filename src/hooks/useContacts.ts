"use client";
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { Profile } from "@/types";

export function useContacts(userId: string | null) {
  const [contacts, setContacts] = useState<Profile[]>([]);
  const [loading, setLoading]   = useState(false);

  const fetchContacts = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    const { data } = await supabase
      .from("contacts")
      .select("*, contact:profiles!contact_id(*)")
      .eq("user_id", userId);
    if (data) setContacts(data.map((c: any) => c.contact as Profile));
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchContacts(); }, [fetchContacts]);

  const addContact = useCallback(async (currentUserId: string, contactId: string) => {
    await supabase.from("contacts").upsert([
      { user_id: currentUserId, contact_id: contactId },
      { user_id: contactId, contact_id: currentUserId },
    ], { onConflict: "user_id,contact_id" });
    await fetchContacts();
  }, [fetchContacts]);

  const removeContact = useCallback(async (currentUserId: string, contactId: string) => {
    await supabase.from("contacts")
      .delete()
      .eq("user_id", currentUserId)
      .eq("contact_id", contactId);
    await fetchContacts();
  }, [fetchContacts]);

  const searchUsers = useCallback(async (query: string): Promise<Profile[]> => {
    if (!query.trim()) return [];
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .or(`username.ilike.%${query}%,full_name.ilike.%${query}%`)
      .neq("id", userId ?? "")
      .limit(20);
    return (data ?? []) as Profile[];
  }, [userId]);

  return { contacts, loading, addContact, removeContact, searchUsers, refetch: fetchContacts };
}
