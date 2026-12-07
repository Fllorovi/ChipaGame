
"use client";

import { useEffect, useMemo, useState } from "react";
import type { BlitzQuestion } from "./BlitzEditor";

type Question = {
  id: string;
  prompt: string;
  placeholder: string;
};

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "note"; text: string }
  | { type: "formula"; formula: string }
  | { type: "list"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] };

type TaskPreviewProps = {
  open: boolean;
  onClose: () => void;
  mode: "round1" | "round2" | "blitz";
  title?: string;
  description?: string;
  questions?: Question[];
  content?: ContentBlock[];
  blitzQuestions?: BlitzQuestion[];
  zone: number;
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0a1628] px-4 py-3.5 text-white outline-none transition-colors placeholder:text-white/35 focus:border-[#55A4FE]/60";

function PreviewHeader({
  onClose,
  mode,
  zone,
}: {
  onClose: () => void;
  mode: TaskPreviewProps["mode"];
  zone: number;
}) {
  const label =
    mode === "round1"
      ? "Первый тур"
      : mode === "round2"
        ? "Второй тур"
        : "Блиц";

  return (
    <div className="mb-5 flex items-center justify-between gap-4">
      <div>
        <div className="mb-1 flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-[#55A4FE]" />
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#72B5FF]">
            Предпросмотр для игрока
          </span>
        </div>

        <p className="text-sm font-bold text-white/55">
          {label}
          {mode !== "blitz" ? ` / Зона ${zone}` : ""}
        </p>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Закрыть предпросмотр"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-xl text-white/65 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
      >
        ×
      </button>
    </div>
  );
}

function Round1Preview({
  title,
  description,
  questions,
}: {
  title: string;
  description: string;
  questions: Question[];
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    setAnswers({});
  }, [title, questions]);

  return (
    <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-[#55A4FE]/30 bg-[#03172c] shadow-[0_25px_90px_rgba(0,0,0,0.55)]">
      <div className="border-b border-white/[0.07] px-5 py-5 sm:px-7">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-[2px] w-7 bg-[#55A4FE]" />
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#72B5FF]">
            Задание
          </span>
        </div>

        <h2 className="text-xl font-black leading-tight text-white sm:text-2xl">
          {title || "Название задания"}
        </h2>
      </div>

      <div className="max-h-[65vh] space-y-5 overflow-y-auto p-5 sm:p-7">
        {description.trim() && (
          <div className="rounded-xl border border-[#55A4FE]/15 bg-[#55A4FE]/[0.08] p-4 sm:p-5">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/85 sm:text-base">
              {description}
            </p>
          </div>
        )}

        <div className="space-y-5">
          {questions.map((question) => (
            <div key={question.id} className="space-y-3">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.04] p-4">
                <p className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#72B5FF]">
                  Пункт {question.id.toUpperCase()}
                </p>

                <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/95 sm:text-base">
                  {question.prompt || "Текст вопроса"}
                </p>
              </div>

              <input
                type="text"
                value={answers[question.id] ?? ""}
                onChange={(event) =>
                  setAnswers((previous) => ({
                    ...previous,
                    [question.id]: event.target.value,
                  }))
                }
                placeholder={question.placeholder || "Введите ответ..."}
                className={inputClass}
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          className="w-full rounded-xl bg-gradient-to-r from-[#087CE8] to-[#1767C5] px-6 py-4 text-sm font-black uppercase tracking-wide text-white shadow-[0_8px_25px_rgba(8,124,232,0.2)]"
        >
          Проверить ответы
        </button>
      </div>
    </div>
  );
}

function Round2Content({ blocks }: { blocks: ContentBlock[] }) {
  return (
    <div className="space-y-4">
      {blocks.map((block, index) => {
        if (block.type === "text") {
          return (
            <p
              key={index}
              className="whitespace-pre-wrap text-sm leading-relaxed text-white/90 sm:text-base"
            >
              {block.text}
            </p>
          );
        }

        if (block.type === "note") {
          return (
            <div
              key={index}
              className="rounded-xl border border-[#55A4FE]/20 bg-[#55A4FE]/[0.09] p-4"
            >
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#B9DCFF] sm:text-base">
                {block.text}
              </p>
            </div>
          );
        }

        if (block.type === "formula") {
          return (
            <div
              key={index}
              className="overflow-x-auto rounded-xl border border-white/[0.07] bg-black/20 px-4 py-5 text-center"
            >
              <p className="whitespace-pre-wrap font-mono text-base font-semibold text-[#8CC5FF] sm:text-lg">
                {block.formula}
              </p>
            </div>
          );
        }

        if (block.type === "list") {
          return (
            <ul
              key={index}
              className="list-disc space-y-2 pl-6 text-sm leading-relaxed text-white/90 sm:text-base"
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{item}</li>
              ))}
            </ul>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={index}
              className="my-4 overflow-x-auto rounded-xl border border-white/10"
            >
              <table className="w-full min-w-[320px] border-collapse text-left text-sm">
                <thead>
                  <tr className="bg-[#55A4FE]/15">
                    {block.headers.map((header, headerIndex) => (
                      <th
                        key={headerIndex}
                        className="border-b border-white/10 px-4 py-3 font-bold text-[#8CC5FF]"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr
                      key={rowIndex}
                      className="border-b border-white/[0.07] last:border-0"
                    >
                      {block.headers.map((_, columnIndex) => (
                        <td
                          key={columnIndex}
                          className={`px-4 py-3 text-white/85 ${
                            columnIndex === 0
                              ? "font-semibold text-[#8CC5FF]"
                              : ""
                          }`}
                        >
                          {row[columnIndex] ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}

function Round2Preview({
  title,
  questions,
  content,
}: {
  title: string;
  questions: Question[];
  content: ContentBlock[];
}) {
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    setAnswers({});
  }, [title, questions, content]);

  return (
    <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-[#55A4FE]/30 bg-[#03172c] shadow-[0_25px_90px_rgba(0,0,0,0.55)]">
      <div className="border-b border-white/[0.07] px-5 py-5 sm:px-7">
        <div className="mb-3 flex items-center gap-2">
          <span className="h-[2px] w-7 bg-[#55A4FE]" />
          <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#72B5FF]">
            Задание
          </span>
        </div>

        <h2 className="text-xl font-black leading-tight text-white sm:text-2xl">
          {title || "Название задания"}
        </h2>
      </div>

      <div className="max-h-[65vh] overflow-y-auto p-5 sm:p-7">
        <div className="rounded-xl border border-[#55A4FE]/15 bg-[#55A4FE]/[0.07] p-4 sm:p-5">
          <Round2Content blocks={content} />

          {questions.length > 0 && (
            <div className="mt-6 space-y-5 border-t border-white/10 pt-5">
              {questions.map((question) => (
                <div key={question.id} className="space-y-3">
                  <p className="whitespace-pre-wrap text-sm font-semibold leading-relaxed text-[#8CC5FF] sm:text-base">
                    {question.prompt || "Текст вопроса"}
                  </p>

                  <input
                    type="text"
                    value={answers[question.id] ?? ""}
                    onChange={(event) =>
                      setAnswers((previous) => ({
                        ...previous,
                        [question.id]: event.target.value,
                      }))
                    }
                    placeholder={question.placeholder || "Введите ответ..."}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          className="mt-6 w-full rounded-xl bg-gradient-to-r from-[#087CE8] to-[#1767C5] px-6 py-4 text-sm font-black uppercase tracking-wide text-white shadow-[0_8px_25px_rgba(8,124,232,0.2)]"
        >
          Проверить ответы
        </button>
      </div>
    </div>
  );
}

function BlitzPreview({
  questions,
}: {
  questions: BlitzQuestion[];
}) {
  const activeQuestions = useMemo(
    () =>
      questions
        .filter((question) => question.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
    [questions]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");

  useEffect(() => {
    setCurrentIndex(0);
    setAnswer("");
  }, [questions]);

  if (activeQuestions.length === 0) {
    return (
      <div className="mx-auto w-full max-w-2xl rounded-2xl border border-white/10 bg-[#07172F] p-10 text-center">
        <p className="text-lg font-bold text-white">
          Нет активных вопросов
        </p>
        <p className="mt-2 text-sm text-white/45">
          Активируй хотя бы один вопрос, чтобы увидеть предпросмотр блица.
        </p>
      </div>
    );
  }

  const question = activeQuestions[currentIndex];
  const isLast = currentIndex === activeQuestions.length - 1;

  function nextQuestion() {
    if (!answer.trim()) return;

    if (!isLast) {
      setCurrentIndex((previous) => previous + 1);
      setAnswer("");
    }
  }

  return (
    <div className="blitz-page mx-auto flex min-h-[420px] w-full max-w-3xl flex-col items-center justify-center rounded-2xl border border-[#55A4FE]/20 bg-[radial-gradient(ellipse_at_50%_25%,#123968_0%,#07172F_55%,#020619_100%)] px-5 py-10 shadow-[0_25px_90px_rgba(0,0,0,0.55)] sm:px-10">
      <div className="mb-8 flex w-full max-w-xl items-center justify-between gap-3">
        <span className="text-[10px] font-black uppercase tracking-[0.25em] text-[#72B5FF]">
          Blitz
        </span>

        <span className="rounded-full border border-[#55A4FE]/25 bg-[#55A4FE]/10 px-3 py-1.5 text-xs font-bold text-[#8CC5FF]">
          {currentIndex + 1} / {activeQuestions.length}
        </span>
      </div>

      <div className="blitz-question-container w-full max-w-xl">
        <div className="blitz-question-number mb-4 text-center text-xs font-black uppercase tracking-[0.2em] text-[#72B5FF]">
          Вопрос {currentIndex + 1} из {activeQuestions.length}
        </div>

        <div className="blitz-question-text mb-8 text-center text-xl font-black leading-relaxed text-white sm:text-2xl">
          {question.question}
        </div>

        <div className="blitz-options mb-6">
          <input
            type="text"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") nextQuestion();
            }}
            placeholder="Введите ваш ответ..."
            className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-4 text-white outline-none placeholder:text-white/40 transition focus:border-blue-400"
          />
        </div>

        <button
          type="button"
          onClick={nextQuestion}
          disabled={!answer.trim() || isLast}
          className="blitz-next-btn w-full rounded-xl bg-gradient-to-r from-[#087CE8] to-[#1767C5] px-6 py-4 text-sm font-black text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLast ? "Последний вопрос" : "Следующий вопрос"}
        </button>

        {isLast && (
          <p className="mt-3 text-center text-xs text-white/35">
            Это последний вопрос предпросмотра.
          </p>
        )}
      </div>
    </div>
  );
}

export default function TaskPreview({
  open,
  onClose,
  mode,
  title = "",
  description = "",
  questions = [],
  content = [],
  blitzQuestions = [],
  zone,
}: TaskPreviewProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/85 px-3 py-5 backdrop-blur-md sm:px-6 sm:py-8"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="my-auto w-full max-w-5xl">
        <PreviewHeader
          onClose={onClose}
          mode={mode}
          zone={zone}
        />

        {mode === "round1" && (
          <Round1Preview
            title={title}
            description={description}
            questions={questions}
          />
        )}

        {mode === "round2" && (
          <Round2Preview
            title={title}
            questions={questions}
            content={content}
          />
        )}

        {mode === "blitz" && (
          <BlitzPreview questions={blitzQuestions} />
        )}

        <p className="mt-4 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-white/25">
          Демонстрационный режим · Ответы не отправляются
        </p>
      </div>
    </div>
  );
}
