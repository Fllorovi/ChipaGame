
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { createClient } from "@/lib/supabase/client";

type AccessStatus = "pending" | "approved" | "denied";

interface Team {
  id: string;
  name: string;
  created_at: string;
}

interface GameState {
  id: number;
  round1_state: "waiting" | "starting" | "ending";
  launch_at: string | null;
  skip_promo: boolean;
}

export default function LobbyPage() {
  const router = useRouter();

  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [accessStatus, setAccessStatus] = useState<AccessStatus | null>(null);
  const [isAccessChecked, setIsAccessChecked] = useState(false);

  const [round1State, setRound1State] = useState<
    "waiting" | "starting" | "ending"
  >("waiting");

  const [skipPromo, setSkipPromo] = useState(false);
  const [launchAt, setLaunchAt] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isFading, setIsFading] = useState(false);

  // Проверка статуса допуска текущего пользователя
  useEffect(() => {
    const supabase = createClient();
    let active = true;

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

      // Проверяем роль пользователя
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (profileError) {
        console.error("Profile loading error:", profileError);
        setIsAccessChecked(true);
        return;
      }

      // Администратору проверка допуска команды не нужна
      if (!profile || profile.role !== "team") {
        setIsAccessChecked(true);
        return;
      }

      // Получаем статус команды текущего пользователя
      const { data: team, error: teamError } = await supabase
        .from("teams")
        .select("access_status")
        .eq("id", user.id)
        .maybeSingle();

      if (!active) return;

      if (teamError) {
        console.error("Team access status error:", teamError);
      } else if (team) {
        setAccessStatus(team.access_status as AccessStatus);
      }

      setIsAccessChecked(true);
    }

    void loadAccessStatus();

    return () => {
      active = false;
    };
  }, []);

  // Загрузка команд и игрового состояния
  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function loadTeams() {
      const { data, error } = await supabase
        .from("teams")
        .select("id, name, created_at")
        .order("created_at", { ascending: true });

      if (!active) return;

      if (error) {
        console.error("Teams loading error:", error);
        setError("Не удалось загрузить список команд.");
        setIsLoading(false);
        return;
      }

      setTeams(data ?? []);
      setError(null);
      setIsLoading(false);
    }

    async function loadGameState() {
      const { data, error } = await supabase
        .from("game_state")
        .select("id, round1_state, launch_at, skip_promo")
        .eq("id", 1)
        .single();

      if (!active) return;

      if (error) {
        console.error("Game state loading error:", error);
        return;
      }

      setRound1State(data.round1_state);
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

  // Синхронизированный отсчёт и переход на страницу промо
  useEffect(() => {
    if (round1State !== "starting" || !launchAt) {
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
            router.replace(skipPromo ? "/round1" : "/promo");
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
  }, [round1State, launchAt, skipPromo, router]);

  // Пока проверяем аккаунт, не показываем лобби
  if (!isAccessChecked) {
    return (
      <>
        <Header />
        <main className="flex min-h-[calc(100svh-76px)] items-center justify-center bg-[#030822] px-5 text-white">
          <div className="text-center">
            <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-2 border-[#55A4FE]/20 border-t-[#55A4FE]" />
            <p className="text-sm text-white/60">Загружаем страницу...</p>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  // Отклонённая команда: отдельная страница
  if (accessStatus === "denied") {
    return (
      <>
        <Header />

        <main className="relative flex min-h-[calc(100svh-76px)] items-center justify-center overflow-hidden bg-[#030822] px-5 py-12 text-white sm:px-8">
          {/* Фоновые свечения */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div
              className="absolute -left-40 top-0 h-[500px] w-[550px] rounded-full blur-[110px]"
              style={{
                background:
                  "radial-gradient(circle, rgba(0,132,255,0.3), transparent 70%)",
              }}
            />

            <div
              className="absolute -right-40 bottom-0 h-[500px] w-[550px] rounded-full blur-[110px]"
              style={{
                background:
                  "radial-gradient(circle, rgba(255,225,90,0.12), transparent 70%)",
              }}
            />

            <div className="absolute inset-0 bg-gradient-to-b from-[#000C3A]/20 via-transparent to-[#030822]/60" />
          </div>

          <section className="relative z-10 mx-auto w-full max-w-3xl overflow-hidden rounded-[32px] border border-[#55A4FE]/20 bg-gradient-to-br from-[#0B1B4D]/95 to-[#06102F]/95 px-6 py-12 text-center shadow-[0_20px_80px_rgba(0,0,0,0.3)] backdrop-blur-xl sm:px-12 sm:py-16">
            <div className="mx-auto mb-8 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FFE15A]/25 bg-[#FFE15A]/10">
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#FFE15A"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 3l2.4 5.2 5.6.7-4.1 3.9 1 5.6-4.9-2.7-4.9 2.7 1-5.6L4 8.9l5.6-.7L12 3z" />
              </svg>
            </div>

            <div className="mb-5 inline-flex rounded-full border border-[#55A4FE]/25 bg-[#55A4FE]/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-[#ABD2FB]">
              ChipaGame · Итоги отбора
            </div>

            <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-5xl">
              Вот это была <span className="text-[#55A4FE]">игра!</span>
            </h1>

            <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg">
              В этот раз пройти во второй тур не получилось, но это совсем не
              повод останавливаться.
            </p>

            <div className="mx-auto mt-9 max-w-xl rounded-2xl border border-[#55A4FE]/15 bg-[#55A4FE]/[0.07] px-6 py-6">
              <h2 className="text-xl font-bold text-[#FFE15A] sm:text-2xl">
                Это ещё не конец!
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-white/65 sm:text-base">
                Вы проверили свои знания, получили новый опыт и стали на шаг
                ближе к следующей победе.
              </p>
            </div>

            <p className="mt-9 text-xl font-extrabold text-white sm:text-2xl">
              В следующий раз — обязательно получится!
              <span className="ml-2 text-[#FFE15A]">🚀</span>
            </p>

            <p className="mt-5 text-sm text-white/45 sm:text-base">
              Спасибо, что играли с нами!
              <br />
              До новых встреч в ChipaGame.
            </p>
          </section>
        </main>

        <Footer />
      </>
    );
  }

  // pending и approved продолжают использовать существующее лобби
  return (
    <>
      <Header />

      <main className="relative min-h-[calc(100svh-76px)] overflow-hidden bg-[#030822] px-5 py-10 text-white sm:px-8">
        {/* Фоновые свечения */}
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
          {/* Заголовок страницы */}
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
              Все команды собираются здесь перед началом игры.
            </p>
          </div>

          {/* Центральный блок ожидания */}
          <section className="relative mb-8 overflow-hidden rounded-[28px] border border-[#55A4FE]/20 bg-gradient-to-br from-[#0B1B4D]/90 to-[#06102F]/90 p-7 shadow-[0_15px_60px_rgba(0,0,0,0.25)] backdrop-blur-xl sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-[#0084FF]/10 blur-[80px]"
            />

            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-[#55A4FE]/25 bg-[#55A4FE]/10 shadow-[0_0_40px_rgba(85,164,254,0.12)]">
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
                {round1State === "starting"
                  ? "Игра запускается"
                  : "Ожидание участников"}
              </span>

              <h2 className="text-2xl font-black sm:text-3xl">
                {round1State === "starting"
                  ? "Приготовьтесь!"
                  : "Скоро всё начнётся"}
              </h2>

              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/50 sm:text-base">
                {round1State === "starting"
                  ? "Организаторы начали игру. Совсем скоро вы перейдёте к следующему этапу."
                  : "Дождитесь, пока организаторы соберут все команды и объявят начало игры. Не закрывайте страницу."}
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-8">
                <div>
                  <div className="text-3xl font-black text-white">
                    {isLoading ? "—" : teams.length}
                  </div>
                  <div className="mt-1 text-xs font-medium text-white/40">
                    Команд в лобби
                  </div>
                </div>

                <div className="h-10 w-px bg-white/10" />

                <div>
                  <div className="flex items-center justify-center gap-2">
                    {round1State === "starting" ? (
                      <span className="text-sm font-bold text-[#FFE15A]">
                        Запускается
                        {countdown !== null ? `: ${countdown}` : "..."}
                      </span>
                    ) : (
                      <>
                        <span className="h-2 w-2 animate-pulse rounded-full bg-[#39E875] shadow-[0_0_10px_#39E875]" />
                        <span className="text-sm font-bold text-[#39E875]">
                          Ожидание
                        </span>
                      </>
                    )}
                  </div>
                  <div className="mt-1 text-xs font-medium text-white/40">
                    Статус первого тура
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Список команд */}
          <section className="overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.04] shadow-2xl shadow-black/10 backdrop-blur-xl">
            <div className="flex flex-col justify-between gap-3 border-b border-white/10 px-6 py-6 sm:flex-row sm:items-center sm:px-8">
              <div>
                <h2 className="text-xl font-bold">Участники лобби</h2>
                <p className="mt-1 text-sm text-white/40">
                  Команды, зарегистрированные для участия
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold text-white/40">
                <span className="h-2 w-2 rounded-full bg-[#39E875] shadow-[0_0_8px_#39E875]" />
                Список команд
              </div>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {isLoading ? (
                <div className="px-6 py-12 text-center text-sm text-white/40 sm:px-8">
                  Загружаем список команд...
                </div>
              ) : error ? (
                <div className="px-6 py-12 text-center text-sm text-red-400 sm:px-8">
                  {error}
                </div>
              ) : teams.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-white/40 sm:px-8">
                  Пока нет зарегистрированных команд.
                </div>
              ) : (
                teams.map((team, index) => (
                  <div
                    key={team.id}
                    className="flex items-center justify-between gap-4 px-6 py-5 transition-colors hover:bg-white/[0.03] sm:px-8"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#55A4FE]/15 bg-[#55A4FE]/10 text-sm font-black text-[#55A4FE]">
                        {String(index + 1).padStart(2, "0")}
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-white sm:text-base">
                          {team.name}
                        </h3>
                        <p className="mt-1 text-xs text-white/35">
                          Участник игры
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 rounded-full border border-[#39E875]/15 bg-[#39E875]/[0.06] px-3 py-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#39E875] shadow-[0_0_7px_#39E875]" />
                      <span className="text-xs font-semibold text-[#39E875]">
                        В лобби
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-white/10 px-6 py-4 text-center sm:px-8">
              <p className="text-xs text-white/30">
                Список будет обновляться автоматически
              </p>
            </div>
          </section>
        </div>
      </main>

      <Footer />

      {/* Затемнение перед переходом */}
      <div
        className={`pointer-events-none fixed inset-0 z-[100] bg-black transition-opacity duration-700 ${
          isFading ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
  );
}
