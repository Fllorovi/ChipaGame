
"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type BlitzTeam = {
  id: string;
  name: string;
  blitz_approved: boolean;
};

export default function BlitzAccessManager() {
  const [teams, setTeams] = useState<BlitzTeam[]>([]);
  const [selectionCompleted, setSelectionCompleted] =
    useState<boolean | null>(null);

  const [loading, setLoading] = useState(true);
  const [savingTeamId, setSavingTeamId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadTeams = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const supabase = createClient();

      const { data: gameState, error: gameStateError } = await supabase
        .from("game_state")
        .select("round2_selection_completed")
        .eq("id", 1)
        .maybeSingle();

      if (gameStateError) throw gameStateError;

      if (!gameState) {
        throw new Error("Не удалось получить состояние игры.");
      }

      const completed =
        gameState.round2_selection_completed === true;

      setSelectionCompleted(completed);

      if (!completed) {
        setTeams([]);
        return;
      }

      const { data, error: teamsError } = await supabase
        .from("teams")
        .select("id, name, blitz_approved")
        .eq("access_status", "approved")
        .eq("is_disqualified", false)
        .order("name", { ascending: true });

      if (teamsError) throw teamsError;

      setTeams(
        (data ?? []).map((team) => ({
          ...team,
          blitz_approved: team.blitz_approved === true,
        })) as BlitzTeam[]
      );
    } catch (err) {
      console.error("Blitz access loading error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить список команд."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTeams();
  }, [loadTeams]);

  async function toggleAccess(team: BlitzTeam) {
    if (savingTeamId || !selectionCompleted) return;

    setSavingTeamId(team.id);
    setError("");
    setMessage("");

    try {
      const supabase = createClient();
      const nextValue = !team.blitz_approved;

      const { data, error: updateError } = await supabase
        .from("teams")
        .update({
          blitz_approved: nextValue,
        })
        .eq("id", team.id)
        .eq("access_status", "approved")
        .eq("is_disqualified", false)
        .select("id")
        .maybeSingle();

      if (updateError) throw updateError;

      if (!data) {
        throw new Error(
          "Не удалось изменить допуск. Возможно, команда больше не проходит условия отбора."
        );
      }

      setTeams((previous) =>
        previous.map((item) =>
          item.id === team.id
            ? { ...item, blitz_approved: nextValue }
            : item
        )
      );

      setMessage(
        nextValue
          ? `Команда «${team.name}» допущена к блицу.`
          : `Допуск команды «${team.name}» к блицу отменён.`
      );
    } catch (err) {
      console.error("Blitz access update error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить допуск."
      );
    } finally {
      setSavingTeamId(null);
    }
  }

  const approvedCount = teams.filter(
    (team) => team.blitz_approved
  ).length;

  return (
    <section className="rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 p-5 shadow-[0_12px_32px_rgba(0,12,35,0.2)] sm:p-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#55A4FE]">
            Blitz / Administration
          </p>

          <h2 className="mt-1 text-2xl font-black text-white">
            Допуск команд к блицу
          </h2>

          <p className="mt-2 text-sm text-white/45">
            Выбери команды, которым разрешено участвовать в блице.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadTeams()}
          disabled={loading || savingTeamId !== null}
          className="rounded-xl border border-[#55A4FE]/30 bg-[#55A4FE]/10 px-4 py-2.5 text-sm font-bold text-[#8CC5FF] transition hover:bg-[#55A4FE]/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "Загрузка..." : "Обновить список"}
        </button>
      </div>

      {loading ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-8 text-center text-sm text-white/45">
          Загрузка списка команд...
        </div>
      ) : error && selectionCompleted === null ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      ) : selectionCompleted === false ? (
        <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/[0.07] p-5 text-sm leading-6 text-yellow-200/80">
          Сначала необходимо завершить ручной отбор команд во второй тур.
          После завершения отбора здесь появится список команд, прошедших
          во второй тур.
        </div>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/55">
              Команд, прошедших во второй тур:{" "}
              <span className="font-bold text-white">
                {teams.length}
              </span>
            </p>

            <p className="rounded-lg border border-[#55A4FE]/20 bg-[#55A4FE]/[0.07] px-3 py-2 text-sm font-bold text-[#8CC5FF]">
              Допущено к блицу: {approvedCount}
            </p>
          </div>

          {teams.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-8 text-center text-sm text-white/45">
              Нет команд, прошедших во второй тур.
            </div>
          ) : (
            <div className="space-y-3">
              {teams.map((team, index) => (
                <div
                  key={team.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#07172F]/80 p-4 transition-colors hover:border-white/20"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#55A4FE]/20 bg-[#55A4FE]/[0.08] text-sm font-black text-[#72B5FF]">
                      {index + 1}
                    </span>

                    <div className="min-w-0">
                      <p className="break-words font-bold text-white">
                        {team.name}
                      </p>

                      <p
                        className={`mt-1 text-xs font-semibold ${
                          team.blitz_approved
                            ? "text-[#39E875]"
                            : "text-white/35"
                        }`}
                      >
                        {team.blitz_approved
                          ? "Допущена к блицу"
                          : "Не допущена к блицу"}
                      </p>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center gap-3">
                    <span className="text-sm font-semibold text-white/65">
                      {team.blitz_approved
                        ? "Допустить"
                        : "Не допускать"}
                    </span>

                    <input
                      type="checkbox"
                      checked={team.blitz_approved}
                      disabled={savingTeamId !== null}
                      onChange={() => void toggleAccess(team)}
                      className="h-5 w-5 cursor-pointer accent-[#087CE8] disabled:cursor-not-allowed"
                    />
                  </label>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {error && selectionCompleted !== null && (
        <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {message && (
        <div className="mt-5 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300">
          {message}
        </div>
      )}

      <p className="mt-5 text-xs leading-5 text-white/30">
        В список включаются только команды со статусом «Прошла во второй
        тур», не имеющие дисквалификации. Допуск к блицу хранится отдельно
        от допуска ко второму туру.
      </p>
    </section>
  );
}
