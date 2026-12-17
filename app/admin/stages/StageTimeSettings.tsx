
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type StageKey = "round1" | "round2" | "blitz";

type StageDuration = {
  hours: number;
  minutes: number;
  seconds: number;
};

type Durations = Record<StageKey, StageDuration>;

const DEFAULT_DURATIONS: Durations = {
  round1: { hours: 0, minutes: 10, seconds: 0 },
  round2: { hours: 0, minutes: 10, seconds: 0 },
  blitz: { hours: 0, minutes: 5, seconds: 0 },
};

const STAGES: {
  key: StageKey;
  title: string;
  description: string;
}[] = [
  {
    key: "round1",
    title: "Первый тур",
    description: "Время, отведённое командам на выполнение заданий первого тура.",
  },
  {
    key: "round2",
    title: "Второй тур",
    description: "Время, отведённое командам на выполнение заданий второго тура.",
  },
  {
    key: "blitz",
    title: "Блиц",
    description: "Максимальная продолжительность одной попытки блица.",
  },
];

function toSeconds(duration: StageDuration) {
  return (
    duration.hours * 3600 +
    duration.minutes * 60 +
    duration.seconds
  );
}

function fromSeconds(total: number): StageDuration {
  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

export default function StageTimeSettings() {
  const [durations, setDurations] =
    useState<Durations>(DEFAULT_DURATIONS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDurations() {
      const supabase = createClient();

      const { data, error: loadError } = await supabase
        .from("game_state")
        .select(
          "round1_duration_seconds, round2_duration_seconds, blitz_duration_seconds"
        )
        .eq("id", 1)
        .single();

      if (!active) return;

      if (loadError) {
        console.error("Duration loading error:", loadError);
        setError("Не удалось загрузить настройки времени.");
        setLoading(false);
        return;
      }

      setDurations({
        round1: fromSeconds(
          Number(data.round1_duration_seconds ?? 600)
        ),
        round2: fromSeconds(
          Number(data.round2_duration_seconds ?? 600)
        ),
        blitz: fromSeconds(
          Number(data.blitz_duration_seconds ?? 300)
        ),
      });

      setLoading(false);
    }

    void loadDurations();

    return () => {
      active = false;
    };
  }, []);

  function updateDuration(
    stage: StageKey,
    field: keyof StageDuration,
    value: string
  ) {
    const parsed = value === "" ? 0 : Number(value);

    if (!Number.isInteger(parsed) || parsed < 0) return;

    if (field !== "hours" && parsed > 59) return;

    setDurations((previous) => ({
      ...previous,
      [stage]: {
        ...previous[stage],
        [field]: parsed,
      },
    }));

    setError("");
    setMessage("");
  }

  async function saveDurations() {
    if (saving) return;

    setError("");
    setMessage("");

    const values = {
      round1_duration_seconds: toSeconds(durations.round1),
      round2_duration_seconds: toSeconds(durations.round2),
      blitz_duration_seconds: toSeconds(durations.blitz),
    };

    if (
      Object.values(values).some(
        (value) => !Number.isInteger(value) || value <= 0
      )
    ) {
      setError("Продолжительность каждого этапа должна быть больше нуля.");
      return;
    }

    setSaving(true);

    try {
      const supabase = createClient();

      const { error: saveError } = await supabase
        .from("game_state")
        .update(values)
        .eq("id", 1);

      if (saveError) throw saveError;

      setMessage("Настройки времени успешно сохранены!");
    } catch (err) {
      console.error("Duration saving error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить настройки времени."
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-[#07172F] px-3 py-3 text-center text-lg font-bold text-white outline-none transition-colors focus:border-[#55A4FE]/60";

  return (
    <section className="rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 p-5 shadow-[0_12px_32px_rgba(0,12,35,0.2)] sm:p-7">
      <div className="mb-7 border-b border-white/10 pb-5">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#55A4FE]">
          ChipaGame / Timing
        </p>

        <h2 className="mt-2 text-2xl font-black">
          Продолжительность этапов
        </h2>

        <p className="mt-2 text-sm text-white/45">
          Установи, сколько времени будет доступно командам на каждый этап игры.
          Настройки сохраняются отдельно от заданий.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-white/50">
          Загрузка настроек времени...
        </div>
      ) : (
        <>
          <div className="space-y-5">
            {STAGES.map((stage) => (
              <div
                key={stage.key}
                className="rounded-xl border border-white/10 bg-[#07172F]/80 p-4 sm:p-5"
              >
                <h3 className="text-lg font-black text-white">
                  {stage.title}
                </h3>

                <p className="mt-1 text-sm text-white/40">
                  {stage.description}
                </p>

                <div className="mt-5 grid grid-cols-3 gap-3">
                  {(
                    [
                      ["hours", "Часы", 99],
                      ["minutes", "Минуты", 59],
                      ["seconds", "Секунды", 59],
                    ] as const
                  ).map(([field, label, max]) => (
                    <label key={field} className="min-w-0">
                      <span className="mb-2 block text-center text-xs font-bold text-white/50">
                        {label}
                      </span>

                      <input
                        type="number"
                        min={0}
                        max={max}
                        step={1}
                        inputMode="numeric"
                        value={durations[stage.key][field]}
                        onChange={(event) =>
                          updateDuration(
                            stage.key,
                            field,
                            event.target.value
                          )
                        }
                        className={inputClass}
                      />
                    </label>
                  ))}
                </div>

                <p className="mt-3 text-right text-xs text-white/35">
                  Всего секунд:{" "}
                  {toSeconds(durations[stage.key]).toLocaleString("ru-RU")}
                </p>
              </div>
            ))}
          </div>

          {error && (
            <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {message && (
            <div className="mt-5 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300">
              {message}
            </div>
          )}

          <div className="mt-7 flex justify-end border-t border-white/10 pt-5">
            <button
              type="button"
              onClick={saveDurations}
              disabled={saving}
              className="rounded-xl bg-[#087CE8] px-7 py-3 text-sm font-black text-white transition-colors hover:bg-[#0069CE] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Сохранение..." : "СОХРАНИТЬ ВРЕМЯ"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
