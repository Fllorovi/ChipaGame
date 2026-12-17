
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import QualificationModal from "@/components/lobby/QualificationModal";
import { createClient } from "@/lib/supabase/client";

type AccessStatus = "pending" | "approved" | "denied";
type RoundState = "waiting" | "starting" | "ending";

interface Team {
    id: string;
    name: string;
    created_at: string;
    access_status: AccessStatus;
    is_disqualified: boolean;
    blitz_approved: boolean;
    is_present: boolean;
}

interface GameState {
    id: number;
    round1_state: RoundState;
    round2_state: RoundState;
    launch_at: string | null;
    skip_promo: boolean;
}

export default function LobbyPage() {
    const router = useRouter();

    const [teams, setTeams] = useState<Team[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [isAccessChecked, setIsAccessChecked] = useState(false);

    const [isQualificationModalOpen, setIsQualificationModalOpen] =
        useState(false);
    const [qualificationModalKey, setQualificationModalKey] =
        useState<string | null>(null);

    const [round1State, setRound1State] =
        useState<RoundState>("waiting");
    const [round2State, setRound2State] =
        useState<RoundState>("waiting");

    const [skipPromo, setSkipPromo] = useState(false);
    const [launchAt, setLaunchAt] = useState<string | null>(null);
    const [countdown, setCountdown] = useState<number | null>(null);
    const [isFading, setIsFading] = useState(false);

    // Проверка допуска текущей команды.
    useEffect(() => {
        const supabase = createClient();

        let active = true;
        let channel: ReturnType<typeof supabase.channel> | null = null;

        function applyAccessStatus(status: AccessStatus, teamId: string) {
            if (!active) return;

            const storageKey = `chipa-qualified-notice-${teamId}`;
            setQualificationModalKey(storageKey);

            if (status === "approved") {
                try {
                    const noticeWasShown =
                        localStorage.getItem(storageKey) === "shown";

                    setIsQualificationModalOpen(!noticeWasShown);
                } catch (error) {
                    console.error(
                        "Qualification notice storage error:",
                        error
                    );
                    setIsQualificationModalOpen(true);
                }
            } else {
                try {
                    localStorage.removeItem(storageKey);
                } catch (error) {
                    console.error(
                        "Qualification notice storage error:",
                        error
                    );
                }

                setIsQualificationModalOpen(false);
            }
        }

        async function loadAccessStatus() {
            const {
                data: { user },
                error: userError,
            } = await supabase.auth.getUser();

            if (!active) return;

            if (userError || !user) {
                setIsAccessChecked(true);
                return;
            }

            const { data: team, error: teamError } = await supabase
                .from("teams")
                .select("id, access_status")
                .eq("id", user.id)
                .maybeSingle();

            if (!active) return;

            if (teamError) {
                console.error("Team access status error:", teamError);
                setIsAccessChecked(true);
                return;
            }

            if (!team) {
                setIsAccessChecked(true);
                return;
            }

            applyAccessStatus(team.access_status as AccessStatus, team.id);

            channel = supabase
                .channel(`lobby-access-status-${team.id}`)
                .on(
                    "postgres_changes",
                    {
                        event: "UPDATE",
                        schema: "public",
                        table: "teams",
                        filter: `id=eq.${team.id}`,
                    },
                    (payload) => {
                        const updatedTeam = payload.new as {
                            id: string;
                            access_status: AccessStatus;
                        };

                        applyAccessStatus(
                            updatedTeam.access_status,
                            updatedTeam.id
                        );
                    }
                )
                .subscribe();

            setIsAccessChecked(true);
        }

        void loadAccessStatus();

        return () => {
            active = false;

            if (channel) {
                void supabase.removeChannel(channel);
            }
        };
    }, []);

    // Загрузка команд и игрового состояния.
    useEffect(() => {
        const supabase = createClient();

        let active = true;

        async function loadTeams() {
            const [teamsResult, adminsResult] = await Promise.all([
                supabase
                    .from("teams")
                    .select(
                        "id, name, created_at, access_status, is_disqualified, blitz_approved, is_present"
                    )
                    .eq("is_present", true)
                    .eq("is_disqualified", false)
                    .order("created_at", { ascending: true }),

                supabase
                    .from("profiles")
                    .select("id")
                    .eq("role", "admin"),
            ]);

            if (!active) return;

            if (teamsResult.error) {
                console.error(
                    "Teams loading error:",
                    teamsResult.error
                );

                setError("Не удалось загрузить список команд.");
                setIsLoading(false);
                return;
            }

            if (adminsResult.error || !adminsResult.data) {
                console.error(
                    "Admin profiles loading error:",
                    adminsResult.error
                );

                setError("Не удалось проверить список администраторов.");
                setIsLoading(false);
                return;
            }

            const adminIds = new Set(
                adminsResult.data.map((profile) => profile.id)
            );

            // Исключаем администраторов из списка команд.
            const visibleTeams = (teamsResult.data ?? []).filter(
                (team) => !adminIds.has(team.id)
            );

            setTeams(
                visibleTeams.map((team) => ({
                    ...team,
                    is_disqualified: team.is_disqualified === true,
                    blitz_approved: team.blitz_approved === true,
                    is_present: team.is_present === true,
                })) as Team[]
            );

            setError(null);
            setIsLoading(false);
        }

        async function loadGameState() {
            const { data, error } = await supabase
                .from("game_state")
                .select(
                    "id, round1_state, round2_state, launch_at, skip_promo"
                )
                .eq("id", 1)
                .single();

            if (!active) return;

            if (error) {
                console.error("Game state loading error:", error);
                return;
            }

            setRound1State(data.round1_state);
            setRound2State(data.round2_state);
            setLaunchAt(data.launch_at);
            setSkipPromo(data.skip_promo);
        }

        void loadTeams();
        void loadGameState();

        const channel = supabase
            .channel("lobby-realtime")
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "teams",
                },
                () => {
                    void loadTeams();
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "UPDATE",
                    schema: "public",
                    table: "game_state",
                    filter: "id=eq.1",
                },
                (payload) => {
                    if (!active) return;

                    const newState = payload.new as GameState;

                    setRound1State(newState.round1_state);
                    setRound2State(newState.round2_state);
                    setLaunchAt(newState.launch_at);
                    setSkipPromo(newState.skip_promo);
                }
            )
            .subscribe((status) => {
                if (status === "CHANNEL_ERROR") {
                    console.error("Lobby Realtime connection error");
                }
            });

        return () => {
            active = false;
            void supabase.removeChannel(channel);
        };
    }, []);

    // Синхронизированный отсчёт и переход к туру.
    useEffect(() => {
        const isRound2Starting = round2State === "starting";
        const isRound1Starting = round1State === "starting";

        if ((!isRound1Starting && !isRound2Starting) || !launchAt) {
            setCountdown(null);
            return;
        }

        const launchTime = new Date(launchAt).getTime();

        if (Number.isNaN(launchTime)) {
            console.error("Invalid launch_at value:", launchAt);
            return;
        }

        let redirectTimeout: ReturnType<typeof setTimeout> | null = null;

        function updateCountdown() {
            const remaining = Math.max(
                0,
                Math.ceil((launchTime - Date.now()) / 1000)
            );

            setCountdown(remaining);

            if (remaining <= 0) {
                setIsFading(true);

                if (redirectTimeout === null) {
                    redirectTimeout = setTimeout(() => {
                        if (isRound2Starting) {
                            router.replace("/round2-promo");
                        } else {
                            router.replace(skipPromo ? "/round1" : "/promo");
                        }
                    }, 700);
                }
            }
        }

        updateCountdown();

        const interval = setInterval(updateCountdown, 100);

        return () => {
            clearInterval(interval);

            if (redirectTimeout !== null) {
                clearTimeout(redirectTimeout);
            }
        };
    }, [round1State, round2State, launchAt, skipPromo, router]);

    function closeQualificationModal() {
        if (qualificationModalKey) {
            try {
                localStorage.setItem(qualificationModalKey, "shown");
            } catch (error) {
                console.error(
                    "Qualification notice storage error:",
                    error
                );
            }
        }

        setIsQualificationModalOpen(false);
    }

    const isRound2Starting = round2State === "starting";
    const isRound1Starting = round1State === "starting";
    const isGameStarting = isRound1Starting || isRound2Starting;

    // Статистика команд.
    // Дисквалифицированные команды и администраторы уже исключены
    // при загрузке списка teams.
    const eligibleTeams = teams;

    const secondRoundTeams = eligibleTeams.filter(
        (team) => team.access_status === "approved"
    );

    const blitzTeams = secondRoundTeams.filter(
        (team) => team.blitz_approved
    );

    const deniedTeams = eligibleTeams.filter(
        (team) => team.access_status === "denied"
    );

    const pendingTeams = eligibleTeams.filter(
        (team) => team.access_status === "pending"
    );

    // Определяем текущий этап.
    const isBlitzStage = round2State === "ending";

    const isSecondRoundStage =
        !isBlitzStage &&
        (round1State === "ending" || round2State === "starting");

    // Команды, которые готовятся к текущему этапу.
    const teamsPreparing = isBlitzStage
        ? blitzTeams
        : isSecondRoundStage
            ? secondRoundTeams
            : teams;

    const stageTitle = isBlitzStage
        ? "Команд готовится к блицу"
        : isSecondRoundStage
            ? "Команд готовится ко второму туру"
            : "Команд готовится к первому раунду";

    const teamListTitle = isBlitzStage
        ? "Команды, допущенные к блицу"
        : isSecondRoundStage
            ? "Команды, допущенные ко второму туру"
            : "Все команды";

    // Закрытие страницы до проверки аккаунта.
    if (!isAccessChecked) {
        return (
            <>
                <Header />
                <main className="flex min-h-[calc(100svh-76px)] items-center justify-center bg-[#030822] px-5 text-white">
                    <div className="text-center">
                        <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-2 border-[#55A4FE]/20 border-t-[#55A4FE]" />
                        <p className="text-sm text-white/60">
                            Загружаем страницу...
                        </p>
                    </div>
                </main>
                <Footer />
            </>
        );
    }

    return (
        <>
            <Header />

            <main className="relative min-h-[calc(100svh-76px)] overflow-hidden bg-[#030822] px-5 py-10 text-white sm:px-8">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                    <div
                        className="storm-glow absolute -left-40 top-0 h-[500px] w-[550px] rounded-full blur-[100px]"
                        style={{
                            background:
                                "radial-gradient(circle, rgba(0,132,255,0.35), transparent 70%)",
                        }}
                    />

                    <div
                        className="storm-glow absolute -right-40 top-[30%] h-[550px] w-[600px] rounded-full blur-[110px]"
                        style={{
                            background:
                                "radial-gradient(circle, rgba(85,164,254,0.25), transparent 70%)",
                        }}
                    />

                    <div className="absolute inset-0 bg-gradient-to-b from-[#000C3A]/20 via-transparent to-[#030822]/60" />
                </div>

                <div className="relative z-10 mx-auto max-w-7xl">
                    <div className="mb-10">
                        <div className="mb-3 flex items-center gap-3">
                            <span className="h-px w-10 bg-[#55A4FE]" />
                            <span className="text-xs font-bold uppercase tracking-[0.3em] text-[#55A4FE]">
                                ChipaGame / Lobby
                            </span>
                        </div>

                        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                            Игровое <span className="text-[#55A4FE]">лобби</span>
                        </h1>

                        <p className="mt-2 text-sm text-white/45 sm:text-base">
                            Информация о командах, готовящихся к текущему этапу игры.
                        </p>
                    </div>

                    {/* Состояние игры */}
                    <section className="relative mb-8 overflow-hidden rounded-[28px] border border-[#55A4FE]/20 bg-gradient-to-br from-[#0B1B4D]/90 to-[#06102F]/90 p-7 shadow-[0_15px_60px_rgba(0,0,0,0.25)] backdrop-blur-xl sm:p-10">
                        <div className="relative z-10 flex flex-col items-center text-center">
                            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-[#55A4FE]/25 bg-[#55A4FE]/10">
                                <svg
                                    width="38"
                                    height="38"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="#55A4FE"
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <circle cx="12" cy="12" r="9" />
                                    <path d="M12 7v5l3 2" />
                                </svg>
                            </div>

                            <span className="mb-4 rounded-full border border-[#55A4FE]/25 bg-[#55A4FE]/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-[#ABD2FB]">
                                {isGameStarting
                                    ? isRound2Starting
                                        ? "Запускается второй тур"
                                        : "Игра запускается"
                                    : "Ожидание участников"}
                            </span>

                            <h2 className="text-2xl font-black sm:text-3xl">
                                {isGameStarting
                                    ? "Приготовьтесь!"
                                    : "Скоро всё начнётся"}
                            </h2>

                            <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/50 sm:text-base">
                                {isGameStarting
                                    ? isRound2Starting
                                        ? "Организаторы начали второй тур. Совсем скоро вы перейдёте к его началу."
                                        : "Организаторы начали игру. Совсем скоро вы перейдёте к следующему этапу."
                                    : "Следите за подготовкой команд и дождитесь объявления начала игры."}
                            </p>

                            <div className="mt-8 flex flex-wrap items-center justify-center gap-8">
                                <div>
                                    <div className="text-4xl font-black text-[#39E875] sm:text-5xl">
                                        {isLoading ? "—" : teamsPreparing.length}
                                    </div>
                                    <div className="mt-2 text-sm font-semibold text-white/60">
                                        {stageTitle}
                                    </div>
                                </div>

                                <div className="h-10 w-px bg-white/10" />

                                <div>
                                    {isGameStarting ? (
                                        <span className="text-sm font-bold text-[#FFE15A]">
                                            Запуск: {countdown !== null ? countdown : "..."}
                                        </span>
                                    ) : (
                                        <span className="text-sm font-bold text-[#39E875]">
                                            Ожидание
                                        </span>
                                    )}
                                    <div className="mt-1 text-xs font-medium text-white/40">
                                        Состояние
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Список команд текущего этапа */}
                    <section className="mb-7 overflow-hidden rounded-2xl border border-[#55A4FE]/20 bg-white/[0.035]">
                        <div className="border-b border-white/10 px-5 py-5 sm:px-7">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-black text-white">
                                        {teamListTitle}
                                    </h2>
                                    <p className="mt-1 text-sm text-white/40">
                                        Команды, участвующие в подготовке к текущему этапу.
                                    </p>
                                </div>

                                <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-sm font-bold text-white">
                                    {isLoading ? "—" : teamsPreparing.length}
                                </span>
                            </div>
                        </div>

                        {isLoading ? (
                            <p className="px-5 py-7 text-center text-sm text-white/45">
                                Загружаем команды...
                            </p>
                        ) : error ? (
                            <p className="px-5 py-7 text-center text-sm text-red-400">
                                {error}
                            </p>
                        ) : teamsPreparing.length === 0 ? (
                            <p className="px-5 py-7 text-center text-sm text-white/40">
                                Пока нет команд для этого этапа.
                            </p>
                        ) : (
                            <div className="divide-y divide-white/[0.06]">
                                {teamsPreparing.map((team, index) => (
                                    <div
                                        key={team.id}
                                        className="flex items-center gap-3 px-5 py-4 sm:px-7"
                                    >
                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-xs font-bold text-white/50">
                                            {String(index + 1).padStart(2, "0")}
                                        </span>

                                        <span className="break-words text-sm font-bold text-white">
                                            {team.name}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </main>

            <Footer />

            {isQualificationModalOpen && (
                <QualificationModal onClose={closeQualificationModal} />
            )}

            <div
                className={`pointer-events-none fixed inset-0 z-[100] bg-black transition-opacity duration-700 ${
                    isFading ? "opacity-100" : "opacity-0"
                }`}
            />
        </>
    );
}
