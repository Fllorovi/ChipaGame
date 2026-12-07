
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type BlitzQuestion = {
  id: number;
  question: string;
  sort_order: number;
  is_active: boolean;
  correct_answers: string[];
};

type BlitzQuestionRow = {
  id: number;
  question: string;
  sort_order: number;
  is_active: boolean;
};

type BlitzAnswerRow = {
  question_id: number;
  correct_answers: string[];
};

type BlitzEditorProps = {
  onPreview: (questions: BlitzQuestion[]) => void;
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#07172F] px-4 py-3 text-white outline-none transition-colors placeholder:text-white/25 focus:border-[#55A4FE]/60";

export default function BlitzEditor({ onPreview }: BlitzEditorProps) {
  const supabase = createClient();

  const [questions, setQuestions] = useState<BlitzQuestion[]>([]);
  const [originalIds, setOriginalIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadQuestions() {
    setLoading(true);
    setError("");

    const [questionResult, answerResult] = await Promise.all([
      supabase
        .from("blitz_questions")
        .select("id, question, sort_order, is_active")
        .order("sort_order"),

      supabase
        .from("blitz_question_keys")
        .select("question_id, correct_answers"),
    ]);

    if (questionResult.error) {
      console.error(questionResult.error);
      setError("Не удалось загрузить вопросы блица.");
      setLoading(false);
      return;
    }

    if (answerResult.error) {
      console.error(answerResult.error);
      setError("Не удалось загрузить правильные ответы блица.");
      setLoading(false);
      return;
    }

    const answerMap = new Map<number, string[]>();

    (answerResult.data as BlitzAnswerRow[] | null)?.forEach((item) => {
      answerMap.set(item.question_id, item.correct_answers ?? []);
    });

    const loaded = (
      (questionResult.data ?? []) as BlitzQuestionRow[]
    ).map((item) => ({
      ...item,
      correct_answers: answerMap.get(item.id) ?? [],
    }));

    setQuestions(loaded);
    setOriginalIds(loaded.map((item) => item.id));
    setLoading(false);
  }

  useEffect(() => {
    void loadQuestions();
  }, []);

  function addQuestion() {
    const temporaryId =
      -Date.now() - Math.floor(Math.random() * 100000);

    setQuestions((previous) => [
      ...previous,
      {
        id: temporaryId,
        question: "",
        sort_order: previous.length + 1,
        is_active: true,
        correct_answers: [""],
      },
    ]);
  }

  function updateQuestion(
    id: number,
    field: "question" | "is_active" | "correct_answers",
    value: string | boolean | string[]
  ) {
    setQuestions((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  }

  function removeQuestion(id: number) {
    setQuestions((previous) =>
      previous
        .filter((item) => item.id !== id)
        .map((item, index) => ({
          ...item,
          sort_order: index + 1,
        }))
    );
  }

  function moveQuestion(id: number, direction: -1 | 1) {
    setQuestions((previous) => {
      const currentIndex = previous.findIndex((item) => item.id === id);
      const nextIndex = currentIndex + direction;

      if (
        currentIndex < 0 ||
        nextIndex < 0 ||
        nextIndex >= previous.length
      ) {
        return previous;
      }

      const updated = [...previous];

      [updated[currentIndex], updated[nextIndex]] = [
        updated[nextIndex],
        updated[currentIndex],
      ];

      return updated.map((item, index) => ({
        ...item,
        sort_order: index + 1,
      }));
    });
  }

  async function saveQuestions() {
    if (saving) return;

    setError("");
    setMessage("");

    if (questions.length === 0) {
      setError("Добавь хотя бы один вопрос.");
      return;
    }

    for (let index = 0; index < questions.length; index++) {
      const item = questions[index];

      if (!item.question.trim()) {
        setError(`Заполни формулировку вопроса №${index + 1}.`);
        return;
      }

      if (!item.correct_answers.some((answer) => answer.trim())) {
        setError(`Добавь правильный ответ для вопроса №${index + 1}.`);
        return;
      }
    }

    setSaving(true);

    try {
      const savedIds: number[] = [];

      for (let index = 0; index < questions.length; index++) {
        const item = questions[index];

        const questionData = {
          question: item.question.trim(),
          sort_order: index + 1,
          is_active: item.is_active,
          updated_at: new Date().toISOString(),
        };

        let questionId: number;

        if (item.id > 0) {
          const { error: updateError } = await supabase
            .from("blitz_questions")
            .update(questionData)
            .eq("id", item.id);

          if (updateError) throw updateError;

          questionId = item.id;
        } else {
          const { data, error: insertError } = await supabase
            .from("blitz_questions")
            .insert(questionData)
            .select("id")
            .single();

          if (insertError) throw insertError;

          questionId = data.id;
        }

        savedIds.push(questionId);

        const correctAnswers = [
          ...new Set(
            item.correct_answers
              .map((answer) => answer.trim())
              .filter(Boolean)
          ),
        ];

        const { error: answerError } = await supabase
          .from("blitz_question_keys")
          .upsert(
            {
              question_id: questionId,
              correct_answers: correctAnswers,
            },
            { onConflict: "question_id" }
          );

        if (answerError) throw answerError;
      }

      const removedIds = originalIds.filter(
        (id) => !savedIds.includes(id)
      );

      if (removedIds.length > 0) {
        const { error: deleteError } = await supabase
          .from("blitz_questions")
          .delete()
          .in("id", removedIds);

        if (deleteError) throw deleteError;
      }

      await loadQuestions();
      setMessage("Вопросы блица успешно сохранены!");
    } catch (err) {
      console.error("Blitz saving error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить вопросы блица."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 p-5 shadow-[0_12px_32px_rgba(0,12,35,0.2)] sm:p-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#55A4FE]">
            ChipaGame / Blitz
          </p>
          <h2 className="mt-1 text-2xl font-black">Редактор блица</h2>
          <p className="mt-2 text-sm text-white/40">
            Независимый список вопросов, не связанный с зонами карты.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onPreview(questions)}
            className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm font-bold text-white hover:bg-white/10"
          >
            <span className="mr-2">◉</span>
            Предпросмотр
          </button>

          <button
            type="button"
            onClick={addQuestion}
            className="rounded-xl border border-[#55A4FE]/25 bg-[#55A4FE]/[0.08] px-4 py-3 text-sm font-bold text-[#72B5FF] hover:bg-[#55A4FE]/15"
          >
            + Добавить вопрос
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-10 text-center text-white/45">
          Загрузка вопросов блица...
        </div>
      ) : (
        <>
          {questions.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-white/40">
              Вопросов пока нет. Нажми «Добавить вопрос».
            </div>
          )}

          <div className="space-y-4">
            {questions.map((item, index) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-[#07172F]/80 p-4 sm:p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-bold text-white">
                    <span className="mr-2 text-[#55A4FE]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    Вопрос {index + 1}
                  </h3>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => moveQuestion(item.id, -1)}
                      disabled={index === 0}
                      className="rounded-lg border border-white/10 px-3 py-2 text-sm text-white/60 hover:bg-white/10 disabled:opacity-20"
                    >
                      ↑
                    </button>

                    <button
                      type="button"
                      onClick={() => moveQuestion(item.id, 1)}
                      disabled={index === questions.length - 1}
                      className="rounded-lg border border-white/10 px-3 py-2 text-sm text-white/60 hover:bg-white/10 disabled:opacity-20"
                    >
                      ↓
                    </button>

                    <button
                      type="button"
                      onClick={() => removeQuestion(item.id)}
                      className="rounded-lg px-3 py-2 text-sm font-semibold text-red-400 hover:bg-red-500/10"
                    >
                      Удалить
                    </button>
                  </div>
                </div>

                <label className="mb-2 block text-sm font-bold text-white/65">
                  Формулировка вопроса
                </label>

                <textarea
                  rows={3}
                  value={item.question}
                  onChange={(event) =>
                    updateQuestion(item.id, "question", event.target.value)
                  }
                  placeholder="Введите вопрос..."
                  className={`${inputClass} mb-4 resize-y`}
                />

                <label className="mb-2 block text-sm font-bold text-white/65">
                  Правильные варианты ответа
                </label>

                <textarea
                  rows={3}
                  value={item.correct_answers.join("\n")}
                  onChange={(event) =>
                    updateQuestion(
                      item.id,
                      "correct_answers",
                      event.target.value.split("\n")
                    )
                  }
                  placeholder="Каждый допустимый ответ вводится с новой строки"
                  className={`${inputClass} resize-y`}
                />

                <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm font-semibold text-white/75">
                  <input
                    type="checkbox"
                    checked={item.is_active}
                    onChange={(event) =>
                      updateQuestion(
                        item.id,
                        "is_active",
                        event.target.checked
                      )
                    }
                    className="h-4 w-4 accent-[#55A4FE]"
                  />
                  Вопрос участвует в блице
                </label>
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
              onClick={saveQuestions}
              disabled={saving}
              className="rounded-xl bg-[#087CE8] px-7 py-3 text-sm font-black text-white transition-colors hover:bg-[#0069CE] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Сохранение..." : "СОХРАНИТЬ ВОПРОСЫ"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
