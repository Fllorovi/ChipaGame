"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import BlitzInvitationCard from "@/components/BlitzInvitationCard";

type InvitationData = {
    show: boolean;
    teamName: string | null;
};

export default function BlitzInvitationGlobal() {
    const router = useRouter();
    const pathname = usePathname();

    const [invitation, setInvitation] =
        useState<InvitationData | null>(null);

    // Загружаем состояние приглашения с сервера.
    const loadInvitation = useCallback(async () => {
        try {
            const response = await fetch(
                "/api/blitz/invitation",
                {
                    method: "GET",
                    cache: "no-store",
                }
            );

            if (!response.ok) {
                return;
            }

            const data = await response.json();

            setInvitation({
                show: data.show === true,
                teamName: data.teamName ?? null,
            });
        } catch (error) {
            console.error(
                "Не удалось загрузить приглашение в блиц:",
                error
            );
        }
    }, []);

    // Проверяем приглашение при загрузке и каждые 5 секунд.
    useEffect(() => {
        loadInvitation();

        const interval = window.setInterval(
            loadInvitation,
            5000
        );

        return () => {
            window.clearInterval(interval);
        };
    }, [loadInvitation]);

    // Не показываем приглашение непосредственно во время блица.
    if (pathname === "/round-blitz") {
        return null;
    }

    // Пока приглашение не загружено или не одобрено, карточку не показываем.
    if (!invitation?.show) {
        return null;
    }

    return (
        <BlitzInvitationCard
            teamName={invitation.teamName ?? undefined}
            onAccept={() => {
                router.push("/round-blitz");
            }}
        />
    );
}


