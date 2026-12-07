
"use client";

import { useState } from "react";
import type { ZoneTask } from "../tasks";

type Props = {
  task: ZoneTask;
  isSubmitting: boolean;
  apiError: string | null;
  onCheck: (answers: Record<string, string>) => void;
  onProceed: () => void;
  answerStatus: "idle" | "wrong" | "correct";
};

export default function TaskModal({
  task,
  isSubmitting,
  apiError,
  onCheck,
  onProceed,
  answerStatus,
}: Props) {
  const [answers, setAnswers] = useState<Record<string, string>>({});

  const handleInputChange = (id: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  };

  const allFilled = task.inputs.every(
    (input) => (answers[input.id] || "").trim().length > 0
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-[#55A4FE]/30 bg-[#03172c] p-6 text-white shadow-2xl shadow-[#55A4FE]/10">

        {/* Заголовок */}
        <div className="mb-5 shrink-0 border-b border-white/10 pb-4">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#69caff]">
            Задание
          </p>

          <h3 className="mt-2 text-xl font-black">
            {task.title}
          </h3>
        </div>

        <div className="space-y-5 overflow-y-auto pr-2 custom-scrollbar">

          {/* Реплика стража и описание испытания */}
          <div className="rounded-xl border border-[#55A4FE]/30 bg-[#55A4FE]/10 p-4 text-base leading-relaxed text-white/90">
            {task.description}
          </div>

          {/* Формулировки заданий и поля ответов */}
          <div className="space-y-5">
            {task.inputs.map((input) => (
              <div key={input.id} className="space-y-2">

                <label className="block text-xs font-bold uppercase text-[#69caff]">
                  Пункт {input.id.toUpperCase()}
                </label>

                {/* Само задание находится над полем ввода */}
                {input.prompt && (
                  <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm font-medium leading-relaxed text-white/90">
                    {input.prompt}
                  </div>
                )}

                {/* Пустое поле для ответа */}
                <input
                  type="text"
                  value={answers[input.id] || ""}
                  onChange={(e) =>
                    handleInputChange(input.id, e.target.value)
                  }
                  disabled={answerStatus !== "idle" || isSubmitting}
                  placeholder=""
                  className="w-full rounded-xl border-2 border-white/10 bg-[#0a1628] p-3 text-sm font-semibold text-white outline-none transition-colors focus:border-[#55A4FE] disabled:opacity-50"
                />
              </div>
            ))}
          </div>

          {apiError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-center">
              <p className="text-sm text-red-300">{apiError}</p>
            </div>
          )}

          {answerStatus === "wrong" && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-center">
              <p className="text-sm font-bold text-red-400">
                Есть ошибки. Остров уходит под воду.
              </p>
            </div>
          )}

          {answerStatus === "correct" && (
            <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-center">
              <p className="text-sm font-bold text-green-400">
                Верно! Руна ваша. Вода отступает.
              </p>
            </div>
          )}
        </div>

        {/* Кнопка */}
        <div className="mt-6 flex shrink-0 gap-3">
          {answerStatus === "correct" || answerStatus === "wrong" ? (
            <button
              onClick={onProceed}
              className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-lg transition-all hover:brightness-110 ${
                answerStatus === "correct"
                  ? "bg-gradient-to-r from-green-600 to-green-700 shadow-green-500/20"
                  : "bg-gradient-to-r from-red-600 to-red-700 shadow-red-500/20"
              }`}
            >
              Продолжить →
            </button>
          ) : (
            <button
              onClick={() => onCheck(answers)}
              disabled={isSubmitting || !allFilled}
              className="flex-1 rounded-xl bg-gradient-to-r from-[#0876c7] to-[#07549a] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Проверка..." : "Сдать ответы"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
