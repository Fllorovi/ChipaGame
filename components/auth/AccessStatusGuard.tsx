
"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AccessStatusGuard() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const supabase = createClient();

    let active = true;
    let checking = false;
    let teamId: string | null = null;

    // Страницы, доступные командам, прошедшим отбор
    const allowedApprovedPaths = [
      "/lobby",
      "/round2-promo",
      "/round2",
      "/rating",
    ];

    async function checkAccessStatus() {
      if (!active || checking) return;

      checking = true;

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user || !active) return;

        // Сначала проверяем роль пользователя
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        if (!active || profileError) return;

        // Администраторы не ограничиваются статусом допуска команды
        if (profile?.role === "admin") {
          return;
        }

        // Проверяем статус допуска обычной команды
        const { data: team, error: teamError } = await supabase
          .from("teams")
          .select("id, access_status")
          .eq("id", user.id)
          .maybeSingle();

        if (!active || teamError || !team) return;

        teamId = team.id;

        // Команды, не прошедшие отбор, отправляются на отдельную страницу
        if (team.access_status === "denied") {
          if (pathname !== "/access-denied") {
            router.replace("/access-denied");
          }

          return;
        }

        // Допущенные команды могут находиться на разрешённых страницах
        if (team.access_status === "approved") {
          const isAllowedPath = allowedApprovedPaths.some(
            (path) => pathname === path
          );

          if (!isAllowedPath) {
            router.replace("/lobby");
          }

          return;
        }
      } catch (error) {
        console.error("Access status check error:", error);
      } finally {
        checking = false;
      }
    }

    void checkAccessStatus();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void checkAccessStatus();
    });

    // Отслеживаем изменения статуса допуска команды
    const channel = supabase
      .channel("access-status-check")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "teams",
        },
        (payload) => {
          if (teamId && payload.new.id === teamId) {
            void checkAccessStatus();
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      subscription.unsubscribe();
      void supabase.removeChannel(channel);
    };
  }, [pathname, router]);

  return null;
}
