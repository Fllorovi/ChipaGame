
"use client";

import { useState } from "react";

export type TaskQuestion = {
  id: string;
  prompt: string;
  placeholder: string;
};

export type TaskContentBlock = {
  type: "text" | "table" | "formula" | "list" | "note";
  text?: string;
  style?: string;
  headers?: string[];
  rows?: string[][];
  items?: string[];
};

export type ZoneTask = {
  title: string;
  description?: string;
  questions: TaskQuestion[];
  content: TaskContentBlock[];
};

type Props = {
  task: ZoneTask;
  isSubmitting: boolean;
  apiError: string | null;
  onCheck: (answers: Record<string, string>) => void;
  onProceed: () => void;
  answerStatus: "idle" | "wrong" | "correct";
};

function ContentBlock({ block }: { block: TaskContentBlock }) {
  switch (block.type) {
    case "text":
      return (
        <p
          className={
            block.style === "quote"
              ? "italic text-[#69caff] text-lg border-l-4 border-[#69caff]/40 pl-4 py-2 bg-white/5 rounded-r-lg"
              : "text-white/90 leading-relaxed"
          }
        >
          {block.text}
        </p>
      );

    case "table":
      return (
        <div className="overflow-x-auto my-4 rounded-xl border border-white/10">
          <table className="w-full text-center text-base border-collapse">
            {block.headers && (
              <thead>
                <tr className="bg-white/5 text-[#69caff]">
                  {block.headers.map((header, index) => (
                    <th
                      key={index}
                      className="border-b border-white/10 p-3 font-semibold"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
            )}

            <tbody className="divide-y divide-white/10">
              {(block.rows || []).map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className={`p-3 ${
                        cellIndex === 0
                          ? "font-semibold text-[#69caff]"
                          : "text-white/90"
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "formula":
      return (
        <div className="bg-black/20 p-4 rounded-xl border border-white/10 font-mono text-[#69caff] text-center text-base whitespace-pre-wrap">
          {block.text}
        </div>
      );

    case "list":
      return (
        <ul className="space-y-2 text-white/90 list-disc pl-5">
          {(block.items || []).map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );

    case "note":
      return (
        <div className="text-sm text-[#69caff]/90 bg-[#69caff]/10 border border-[#69caff]/20 rounded-lg p-3">
          <span className="font-semibold">Примечание: </span>
          {block.text}
        </div>
      );

    default:
      return null;
  }
}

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

  const allFilled =
    task.questions.length > 0 &&
    task.questions.every(
      (question) => (answers[question.id] || "").trim().length > 0
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-[#55A4FE]/30 bg-[#03172c] p-6 text-white shadow-2xl shadow-[#55A4FE]/10 max-h-[90vh] flex flex-col">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#69caff]">
              Испытание стража
            </p>
            <h3 className="mt-1 text-xl font-black">{task.title}</h3>
          </div>
        </div>

        <div className="space-y-4 text-sm overflow-y-auto pr-2 custom-scrollbar">
          <div className="rounded-xl border border-[#55A4FE]/30 bg-[#55A4FE]/10 p-4 space-y-6 text-base leading-relaxed">
            {task.content.map((block, index) => (
              <ContentBlock key={index} block={block} />
            ))}
          </div>

          <div className="space-y-3">
            {task.questions.map((question) => (
              <div key={question.id} className="flex flex-col">
                <label className="text-xs font-bold text-[#69caff] mb-1">
                  {question.prompt}
                </label>

                <input
                  type="text"
                  value={answers[question.id] || ""}
                  onChange={(e) =>
                    handleInputChange(question.id, e.target.value)
                  }
                  disabled={answerStatus !== "idle" || isSubmitting}
                  placeholder={question.placeholder}
                  className="rounded-xl border-2 border-white/10 bg-[#0a1628] p-3 text-sm font-semibold text-white placeholder-white/20 outline-none transition-colors focus:border-[#55A4FE] disabled:opacity-50"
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
            <div className="text-center p-4 rounded-lg bg-red-500/10 border border-red-500/30">
              <p className="text-sm font-bold text-red-400">
                Ответы приняты и сохранены.
              </p>
              <p className="text-sm text-red-300 mt-1">
                К сожалению, есть ошибки. Узел не починен.
              </p>
              <p className="text-xs text-white/50 mt-2">
                Повторная попытка не предусмотрена.
              </p>
            </div>
          )}

          {answerStatus === "correct" && (
            <div className="text-center p-4 rounded-lg bg-green-500/10 border border-green-500/30">
              <p className="text-sm font-bold text-green-400">
                Все ответы верны!
              </p>
              <p className="text-sm text-green-300 mt-1">
                Узел успешно починен.
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 flex gap-3 shrink-0">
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
              {isSubmitting ? "Сохраняем ответы..." : "Сдать ответы"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
