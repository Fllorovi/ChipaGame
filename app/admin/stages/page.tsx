
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BlitzEditor, { type BlitzQuestion } from "./BlitzEditor";
import TaskPreview from "./TaskPreview";
import TableBlockEditor from "./TableBlockEditor";
import { createClient } from "@/lib/supabase/client";

type Question = {
  id: string;
  prompt: string;
  placeholder: string;
};

type Round1Task = {
  zone_id: number;
  title: string;
  description: string;
  questions: Question[];
  is_active: boolean;
};

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "note"; text: string }
  | { type: "formula"; formula: string }
  | { type: "list"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] };

type Round2Task = {
  zone_id: number;
  title: string;
  description: string;
  questions: Question[];
  content: ContentBlock[];
  is_active: boolean;
};

type TaskAnswer = {
  zone_id: number;
  input_id: string;
  correct_answer: string;
};

type RoundNumber = 1 | 2;

type DurationValue = {
  hours: string;
  minutes: string;
  seconds: string;
};

type StageDurations = {
  round1: DurationValue;
  round2: DurationValue;
  blitz: DurationValue;
};

const adminNavItems = [
  { href: "/admin", label: "Управление игрой" },
  { href: "/admin/teams", label: "Управление командами" },
  { href: "/admin/stages", label: "Редактирование туров" },
  { href: "/admin/devtools", label: "DevTools" },
];

const makeId = () =>
  `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

function secondsToDuration(seconds: number): DurationValue {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));

  return {
    hours: String(Math.floor(total / 3600)),
    minutes: String(Math.floor((total % 3600) / 60)),
    seconds: String(total % 60),
  };
}

function durationToSeconds(value: DurationValue): number | null {
  const hours = Number(value.hours || 0);
  const minutes = Number(value.minutes || 0);
  const seconds = Number(value.seconds || 0);

  if (
    !Number.isSafeInteger(hours) ||
    !Number.isSafeInteger(minutes) ||
    !Number.isSafeInteger(seconds) ||
    hours < 0 ||
    minutes < 0 ||
    seconds < 0 ||
    minutes > 59 ||
    seconds > 59
  ) {
    return null;
  }

  const total = hours * 3600 + minutes * 60 + seconds;

  if (!Number.isSafeInteger(total) || total <= 0) {
    return null;
  }

  return total;
}

function normalizeQuestions(value: unknown): Question[] {
  if (!Array.isArray(value)) return [];

  return value.map((question: any) => ({
    id: String(question.id ?? makeId()),
    prompt: String(question.prompt ?? ""),
    placeholder: String(question.placeholder ?? ""),
  }));
}

function normalizeContent(value: unknown): ContentBlock[] {
  if (!Array.isArray(value)) return [];

  return value.map((block: any) => {
    switch (block?.type) {
      case "text":
        return {
          type: "text",
          text: String(block.text ?? ""),
        };

      case "note":
        return {
          type: "note",
          text: String(block.text ?? ""),
        };

      case "formula":
        return {
          type: "formula",
          formula: String(block.formula ?? ""),
        };

      case "list":
        return {
          type: "list",
          items: Array.isArray(block.items)
            ? block.items.map(String)
            : [""],
        };

      case "table": {
        const headers = Array.isArray(block.headers)
          ? block.headers.map(String)
          : ["Столбец 1", "Столбец 2"];

        const rows: string[][] = Array.isArray(block.rows)
          ? block.rows.map((row: unknown) =>
              Array.isArray(row) ? row.map(String) : []
            )
          : [["", ""]];

        return {
          type: "table" as const,
          headers,
          rows: rows.map((row) =>
            Array.from(
              { length: headers.length },
              (_, columnIndex) => row[columnIndex] ?? ""
            )
          ),
        };
      }

      default:
        return {
          type: "text" as const,
          text: String(block?.text ?? ""),
        };
    }
  });
}

export default function StagesPage() {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();

  const [round, setRound] = useState<RoundNumber>(1);
  const [isBlitz, setIsBlitz] = useState(false);
  const [isTimeSettings, setIsTimeSettings] = useState(false);

  const [round1Tasks, setRound1Tasks] = useState<Round1Task[]>([]);
  const [round2Tasks, setRound2Tasks] = useState<Round2Task[]>([]);

  const [round1Answers, setRound1Answers] = useState<
    Record<string, string>
  >({});
  const [round2Answers, setRound2Answers] = useState<
    Record<string, string>
  >({});

  const [selectedZone, setSelectedZone] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Настройки продолжительности этапов.
  const [durations, setDurations] = useState<StageDurations>({
    round1: { hours: "0", minutes: "10", seconds: "0" },
    round2: { hours: "0", minutes: "10", seconds: "0" },
    blitz: { hours: "0", minutes: "5", seconds: "0" },
  });

  const [durationLoading, setDurationLoading] = useState(true);
  const [durationSaving, setDurationSaving] = useState(false);
  const [durationError, setDurationError] = useState("");
  const [durationMessage, setDurationMessage] = useState("");

  // Общее состояние предпросмотра для всех режимов.
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewBlitzQuestions, setPreviewBlitzQuestions] = useState<
    BlitzQuestion[]
  >([]);

  useEffect(() => {
    let active = true;

    async function loadData() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();

      if (!active) return;

      if (profile?.role !== "admin") {
        router.replace("/lobby");
        return;
      }

      const [
        round1TaskResult,
        round1AnswerResult,
        round2TaskResult,
        round2AnswerResult,
        gameStateResult,
      ] = await Promise.all([
        supabase
          .from("round1_tasks")
          .select("zone_id, title, description, questions, is_active")
          .order("zone_id"),

        supabase
          .from("round1_task_answers")
          .select("zone_id, input_id, correct_answer"),

        supabase
          .from("round2_tasks")
          .select(
            "zone_id, title, description, questions, content, is_active"
          )
          .order("zone_id"),

        supabase
          .from("round2_task_answers")
          .select("zone_id, input_id, correct_answer"),

        supabase
          .from("game_state")
          .select(
            "round1_duration_seconds, round2_duration_seconds, blitz_duration_seconds"
          )
          .eq("id", 1)
          .single(),
      ]);

      if (!active) return;

      // Загружаем продолжительность этапов.
      if (gameStateResult.error) {
        setDurationError("Не удалось загрузить настройки времени.");
        console.error("Duration loading error:", gameStateResult.error);
      } else if (gameStateResult.data) {
        setDurations({
          round1: secondsToDuration(
            gameStateResult.data.round1_duration_seconds
          ),
          round2: secondsToDuration(
            gameStateResult.data.round2_duration_seconds
          ),
          blitz: secondsToDuration(
            gameStateResult.data.blitz_duration_seconds
          ),
        });
      }

      setDurationLoading(false);

      if (round1TaskResult.error) {
        setError("Не удалось загрузить задания первого тура.");
        console.error(round1TaskResult.error);
        setLoading(false);
        return;
      }

      if (round1AnswerResult.error) {
        setError("Не удалось загрузить ответы первого тура.");
        console.error(round1AnswerResult.error);
        setLoading(false);
        return;
      }

      if (round2TaskResult.error) {
        setError("Не удалось загрузить задания второго тура.");
        console.error(round2TaskResult.error);
        setLoading(false);
        return;
      }

      if (round2AnswerResult.error) {
        setError("Не удалось загрузить ответы второго тура.");
        console.error(round2AnswerResult.error);
        setLoading(false);
        return;
      }

      const loadedRound1 = (round1TaskResult.data ?? []).map(
        (task: any) => ({
          ...task,
          description: String(task.description ?? ""),
          questions: normalizeQuestions(task.questions),
        })
      ) as Round1Task[];

      const loadedRound2 = (round2TaskResult.data ?? []).map(
        (task: any) => ({
          ...task,
          description: String(task.description ?? ""),
          questions: normalizeQuestions(task.questions),
          content: normalizeContent(task.content),
        })
      ) as Round2Task[];

      const answers1: Record<string, string> = {};
      const answers2: Record<string, string> = {};

      (round1AnswerResult.data as TaskAnswer[] | null)?.forEach(
        (answer) => {
          answers1[`${answer.zone_id}_${answer.input_id}`] =
            answer.correct_answer;
        }
      );

      (round2AnswerResult.data as TaskAnswer[] | null)?.forEach(
        (answer) => {
          answers2[`${answer.zone_id}_${answer.input_id}`] =
            answer.correct_answer;
        }
      );

      setRound1Tasks(loadedRound1);
      setRound2Tasks(loadedRound2);
      setRound1Answers(answers1);
      setRound2Answers(answers2);
      setLoading(false);
    }

    void loadData();

    return () => {
      active = false;
    };
  }, [router]);

  const currentRound1Task = round1Tasks.find(
    (task) => task.zone_id === selectedZone
  );

  const currentRound2Task = round2Tasks.find(
    (task) => task.zone_id === selectedZone
  );

  const currentTask =
    round === 1 ? currentRound1Task : currentRound2Task;

  const currentAnswers =
    round === 1 ? round1Answers : round2Answers;

  function switchRound(nextRound: RoundNumber) {
    setRound(nextRound);
    setIsBlitz(false);
    setIsTimeSettings(false);
    setSelectedZone(1);
    setError("");
    setMessage("");
  }

  function switchBlitz() {
    setIsBlitz(true);
    setIsTimeSettings(false);
    setError("");
    setMessage("");
  }

  function switchTimeSettings() {
    setIsBlitz(false);
    setIsTimeSettings(true);
    setError("");
    setMessage("");
  }

  function updateDuration(
    stage: keyof StageDurations,
    field: keyof DurationValue,
    value: string
  ) {
    if (!/^\d*$/.test(value)) return;

    if (
      field !== "hours" &&
      value !== "" &&
      Number(value) > 59
    ) {
      return;
    }

    setDurations((previous) => ({
      ...previous,
      [stage]: {
        ...previous[stage],
        [field]: value,
      },
    }));

    setDurationError("");
    setDurationMessage("");
  }

  async function saveDurations() {
    if (durationSaving) return;

    setDurationError("");
    setDurationMessage("");

    const round1Seconds = durationToSeconds(durations.round1);
    const round2Seconds = durationToSeconds(durations.round2);
    const blitzSeconds = durationToSeconds(durations.blitz);

    if (
      round1Seconds === null ||
      round2Seconds === null ||
      blitzSeconds === null
    ) {
      setDurationError(
        "Укажи корректное время для всех трёх этапов. Продолжительность должна быть больше нуля."
      );
      return;
    }

    setDurationSaving(true);

    try {
      const { error: saveError } = await supabase
        .from("game_state")
        .update({
          round1_duration_seconds: round1Seconds,
          round2_duration_seconds: round2Seconds,
          blitz_duration_seconds: blitzSeconds,
        })
        .eq("id", 1);

      if (saveError) throw saveError;

      setDurationMessage("Настройки времени успешно сохранены!");
    } catch (err) {
      console.error("Duration saving error:", err);

      setDurationError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить настройки времени."
      );
    } finally {
      setDurationSaving(false);
    }
  }

  function updateRound1Task<K extends keyof Round1Task>(
    field: K,
    value: Round1Task[K]
  ) {
    setRound1Tasks((previous) =>
      previous.map((task) =>
        task.zone_id === selectedZone
          ? { ...task, [field]: value }
          : task
      )
    );
  }

  function updateRound2Task<K extends keyof Round2Task>(
    field: K,
    value: Round2Task[K]
  ) {
    setRound2Tasks((previous) =>
      previous.map((task) =>
        task.zone_id === selectedZone
          ? { ...task, [field]: value }
          : task
      )
    );
  }

  function updateQuestion(
    questionId: string,
    field: keyof Question,
    value: string
  ) {
    if (!currentTask) return;

    const updated = currentTask.questions.map((question) =>
      question.id === questionId
        ? { ...question, [field]: value }
        : question
    );

    if (round === 1) {
      updateRound1Task("questions", updated);
    } else {
      updateRound2Task("questions", updated);
    }
  }

  function updateAnswer(questionId: string, value: string) {
    const key = `${selectedZone}_${questionId}`;

    if (round === 1) {
      setRound1Answers((previous) => ({
        ...previous,
        [key]: value,
      }));
    } else {
      setRound2Answers((previous) => ({
        ...previous,
        [key]: value,
      }));
    }
  }

  function addQuestion() {
    if (!currentTask) return;

    const question: Question = {
      id: makeId(),
      prompt: "",
      placeholder: "",
    };

    if (round === 1) {
      updateRound1Task("questions", [
        ...currentTask.questions,
        question,
      ]);

      setRound1Answers((previous) => ({
        ...previous,
        [`${selectedZone}_${question.id}`]: "",
      }));
    } else {
      updateRound2Task("questions", [
        ...currentTask.questions,
        question,
      ]);

      setRound2Answers((previous) => ({
        ...previous,
        [`${selectedZone}_${question.id}`]: "",
      }));
    }
  }

  function removeQuestion(questionId: string) {
    if (!currentTask || currentTask.questions.length <= 1) return;

    const updated = currentTask.questions.filter(
      (question) => question.id !== questionId
    );

    if (round === 1) {
      updateRound1Task("questions", updated);
    } else {
      updateRound2Task("questions", updated);
    }
  }

  function updateContent(index: number, block: ContentBlock) {
    if (!currentRound2Task) return;

    const updated = [...currentRound2Task.content];
    updated[index] = block;
    updateRound2Task("content", updated);
  }

  function addContentBlock(type: ContentBlock["type"]) {
    if (!currentRound2Task) return;

    let block: ContentBlock;

    switch (type) {
      case "text":
        block = { type: "text", text: "" };
        break;

      case "note":
        block = { type: "note", text: "" };
        break;

      case "formula":
        block = { type: "formula", formula: "" };
        break;

      case "list":
        block = { type: "list", items: [""] };
        break;

      case "table":
        block = {
          type: "table",
          headers: ["Столбец 1", "Столбец 2"],
          rows: [["", ""]],
        };
        break;
    }

    updateRound2Task("content", [
      ...currentRound2Task.content,
      block,
    ]);
  }

  function removeContentBlock(index: number) {
    if (!currentRound2Task) return;

    updateRound2Task(
      "content",
      currentRound2Task.content.filter(
        (_, blockIndex) => blockIndex !== index
      )
    );
  }

  function moveContentBlock(index: number, direction: -1 | 1) {
    if (!currentRound2Task) return;

    const nextIndex = index + direction;

    if (
      nextIndex < 0 ||
      nextIndex >= currentRound2Task.content.length
    ) {
      return;
    }

    const updated = [...currentRound2Task.content];

    [updated[index], updated[nextIndex]] = [
      updated[nextIndex],
      updated[index],
    ];

    updateRound2Task("content", updated);
  }

  async function saveAnswers(
    tableName: "round1_task_answers" | "round2_task_answers",
    questions: Question[],
    answerMap: Record<string, string>
  ) {
    const newAnswers = questions.map((question) => ({
      zone_id: selectedZone,
      input_id: question.id,
      correct_answer: (
        answerMap[`${selectedZone}_${question.id}`] ?? ""
      ).trim(),
    }));

    const { error: upsertError } = await supabase
      .from(tableName)
      .upsert(newAnswers, {
        onConflict: "zone_id,input_id",
      });

    if (upsertError) throw upsertError;

    const currentIds = questions.map((question) => question.id);

    const { data: oldAnswers, error: oldAnswersError } =
      await supabase
        .from(tableName)
        .select("input_id")
        .eq("zone_id", selectedZone);

    if (oldAnswersError) throw oldAnswersError;

    const obsoleteIds = (oldAnswers ?? [])
      .map((answer) => answer.input_id)
      .filter((id) => !currentIds.includes(id));

    if (obsoleteIds.length > 0) {
      const { error: deleteError } = await supabase
        .from(tableName)
        .delete()
        .eq("zone_id", selectedZone)
        .in("input_id", obsoleteIds);

      if (deleteError) throw deleteError;
    }
  }

  function validateTask(
    task: Round1Task | Round2Task,
    answerMap: Record<string, string>
  ) {
    if (!task.title.trim()) {
      return "Укажи название задания.";
    }

    if (task.questions.length === 0) {
      return "В задании должен быть хотя бы один вопрос.";
    }

    for (const question of task.questions) {
      if (!question.prompt.trim()) {
        return "Заполни формулировку каждого вопроса.";
      }

      if (!answerMap[`${selectedZone}_${question.id}`]?.trim()) {
        return "У каждого вопроса должен быть правильный ответ.";
      }
    }

    return "";
  }

  async function saveTask() {
    if (!currentTask || saving) return;

    setError("");
    setMessage("");

    const validationError = validateTask(
      currentTask,
      currentAnswers
    );

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);

    try {
      if (round === 1) {
        const task = currentRound1Task!;

        const { error: taskError } = await supabase
          .from("round1_tasks")
          .update({
            title: task.title.trim(),
            description: task.description?.trim() ?? "",
            questions: task.questions,
            is_active: task.is_active,
            updated_at: new Date().toISOString(),
          })
          .eq("zone_id", selectedZone);

        if (taskError) throw taskError;

        await saveAnswers(
          "round1_task_answers",
          task.questions,
          round1Answers
        );
      } else {
        const task = currentRound2Task!;

        const { error: taskError } = await supabase
          .from("round2_tasks")
          .update({
            title: task.title.trim(),
            description: task.description?.trim() ?? "",
            questions: task.questions,
            content: task.content,
            is_active: task.is_active,
            updated_at: new Date().toISOString(),
          })
          .eq("zone_id", selectedZone);

        if (taskError) throw taskError;

        await saveAnswers(
          "round2_task_answers",
          task.questions,
          round2Answers
        );
      }

      setMessage("Изменения успешно сохранены!");
    } catch (err) {
      console.error("Task saving error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Не удалось сохранить задание."
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-[#07172F] px-4 py-3 text-white outline-none transition-colors placeholder:text-white/25 focus:border-[#55A4FE]/60";

  const smallInputClass =
    "w-full rounded-lg border border-white/10 bg-[#0A1B3B] px-3 py-2.5 text-white outline-none transition-colors focus:border-[#55A4FE]/60";

  return (
    <>
      <Header />

      <main className="relative min-h-[calc(100svh-76px)] overflow-hidden bg-[#020619] px-5 py-8 text-white sm:px-8">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,#123968_0%,#091E40_48%,#020619_100%)]" />
          <div className="absolute -left-32 top-[5%] h-80 w-80 animate-pulse rounded-full bg-[#123968]/25 blur-[110px]" />
          <div className="absolute -right-32 top-[18%] h-96 w-96 animate-pulse rounded-full bg-[#0B4C91]/20 blur-[120px] [animation-delay:1s]" />
          <div className="absolute left-[35%] top-[35%] h-96 w-96 animate-pulse rounded-full bg-[#087CE8]/10 blur-[130px] [animation-delay:2s]" />
          <div className="absolute -bottom-32 left-[5%] h-80 w-80 animate-pulse rounded-full bg-[#123968]/20 blur-[110px] [animation-delay:3s]" />
          <div className="absolute -bottom-40 right-[5%] h-96 w-96 animate-pulse rounded-full bg-[#0B4C91]/20 blur-[130px] [animation-delay:1.5s]" />
          <div className="absolute left-[65%] top-[70%] h-64 w-64 animate-pulse rounded-full bg-[#55A4FE]/[0.07] blur-[100px] [animation-delay:2.5s]" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl">
          <div className="mb-7">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-[2px] w-9 bg-[#55A4FE]" />
              <span className="text-xs font-black uppercase tracking-[0.3em] text-[#55A4FE]">
                ChipaGame / Administration
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              Редактирование туров
            </h1>

            <p className="mt-2 text-sm text-white/45 sm:text-base">
              Управление заданиями, содержимым и правильными ответами.
            </p>
          </div>

          <nav className="mb-7 flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
            {adminNavItems.map((item) => {
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all ${
                    isActive
                      ? "border-[#55A4FE]/40 bg-[#55A4FE]/15 text-[#8CC5FF] shadow-[0_0_18px_rgba(85,164,254,0.12)]"
                      : "border-white/10 bg-white/[0.04] text-white/65 hover:border-[#55A4FE]/30 hover:bg-[#55A4FE]/10 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Вкладки редакторов */}
          <div className="mb-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => switchRound(1)}
              className={`rounded-lg px-5 py-3 text-sm font-bold transition-colors ${
                !isBlitz && !isTimeSettings && round === 1
                  ? "bg-[#234C70] text-white"
                  : "border border-white/10 bg-white/[0.04] text-white/50 hover:bg-white/[0.08]"
              }`}
            >
              Первый тур
            </button>

            <button
              type="button"
              onClick={() => switchRound(2)}
              className={`rounded-lg px-5 py-3 text-sm font-bold transition-colors ${
                !isBlitz && !isTimeSettings && round === 2
                  ? "bg-[#234C70] text-white"
                  : "border border-white/10 bg-white/[0.04] text-white/50 hover:bg-white/[0.08]"
              }`}
            >
              Второй тур
            </button>

            <button
              type="button"
              onClick={switchBlitz}
              className={`rounded-lg px-5 py-3 text-sm font-bold transition-colors ${
                isBlitz
                  ? "bg-[#234C70] text-white"
                  : "border border-white/10 bg-white/[0.04] text-white/50 hover:bg-white/[0.08]"
              }`}
            >
              Блиц
            </button>

            <button
              type="button"
              onClick={switchTimeSettings}
              className={`rounded-lg px-5 py-3 text-sm font-bold transition-colors ${
                isTimeSettings
                  ? "bg-[#234C70] text-white"
                  : "border border-white/10 bg-white/[0.04] text-white/50 hover:bg-white/[0.08]"
              }`}
            >
              Время этапов
            </button>
          </div>

          {isTimeSettings ? (
            <section className="rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 p-5 shadow-[0_12px_32px_rgba(0,12,35,0.2)] sm:p-7">
              <div className="mb-5">
                <p className="text-xs font-black uppercase tracking-[0.2em] text-[#55A4FE]">
                  Game settings
                </p>

                <h2 className="mt-1 text-2xl font-black">
                  Продолжительность этапов
                </h2>

                <p className="mt-2 text-sm text-white/45">
                  Установи, сколько времени будет отведено командам на каждый этап.
                </p>
              </div>

              {durationLoading ? (
                <div className="py-5 text-center text-sm text-white/45">
                  Загрузка настроек времени...
                </div>
              ) : (
                <div className="space-y-5">
                  {(
                    [
                      ["round1", "Первый тур"],
                      ["round2", "Второй тур"],
                      ["blitz", "Блиц"],
                    ] as const
                  ).map(([stage, label]) => (
                    <div
                      key={stage}
                      className="rounded-xl border border-white/10 bg-[#07172F]/70 p-4"
                    >
                      <h3 className="mb-4 font-bold text-white">
                        {label}
                      </h3>

                      <div className="grid grid-cols-3 gap-3">
                        {(
                          [
                            ["hours", "Часы"],
                            ["minutes", "Минуты"],
                            ["seconds", "Секунды"],
                          ] as const
                        ).map(([field, fieldLabel]) => (
                          <label key={field} className="min-w-0">
                            <span className="mb-2 block text-xs font-semibold text-white/45">
                              {fieldLabel}
                            </span>

                            <input
                              type="number"
                              min="0"
                              max={field === "hours" ? undefined : 59}
                              step="1"
                              inputMode="numeric"
                              value={durations[stage][field]}
                              onChange={(event) =>
                                updateDuration(
                                  stage,
                                  field,
                                  event.target.value
                                )
                              }
                              className="w-full rounded-xl border border-white/10 bg-[#0A1B3B] px-3 py-3 text-center text-xl font-black text-white outline-none transition-colors focus:border-[#55A4FE]/60"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}

                  {durationError && (
                    <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                      {durationError}
                    </div>
                  )}

                  {durationMessage && (
                    <div className="rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300">
                      {durationMessage}
                    </div>
                  )}

                  <div className="flex justify-end border-t border-white/10 pt-5">
                    <button
                      type="button"
                      onClick={saveDurations}
                      disabled={durationSaving}
                      className="rounded-xl bg-[#087CE8] px-7 py-3 text-sm font-black text-white transition-colors hover:bg-[#0069CE] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {durationSaving
                        ? "СОХРАНЕНИЕ..."
                        : "СОХРАНИТЬ ВРЕМЯ"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          ) : loading ? (
            <div className="rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 p-12 text-center text-white/50">
              Загрузка заданий...
            </div>
          ) : isBlitz ? (
            <BlitzEditor
              onPreview={(questions) => {
                setPreviewBlitzQuestions(questions);
                setPreviewOpen(true);
              }}
            />
          ) : (
            <div className="grid items-start gap-5 lg:grid-cols-[270px_minmax(0,1fr)]">
              <aside className="h-fit rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 p-4 shadow-[0_12px_32px_rgba(0,12,35,0.2)]">
                <h2 className="mb-4 px-2 text-xs font-black uppercase tracking-[0.2em] text-white/45">
                  Зоны {round === 1 ? "первого" : "второго"} тура
                </h2>

                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map((zoneId) => {
                    const task =
                      round === 1
                        ? round1Tasks.find(
                            (item) => item.zone_id === zoneId
                          )
                        : round2Tasks.find(
                            (item) => item.zone_id === zoneId
                          );

                    return (
                      <button
                        key={zoneId}
                        type="button"
                        onClick={() => {
                          setSelectedZone(zoneId);
                          setError("");
                          setMessage("");
                        }}
                        disabled={!task}
                        className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                          selectedZone === zoneId
                            ? "border-[#55A4FE]/40 bg-[#234C70]/70"
                            : "border-white/[0.08] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.05]"
                        } disabled:opacity-30`}
                      >
                        <span className="block text-xs font-bold text-white/40">
                          ЗОНА {zoneId}
                        </span>

                        <span className="mt-1 block font-bold text-white">
                          {task?.title ?? "Задание отсутствует"}
                        </span>

                        {task && (
                          <span
                            className={`mt-2 inline-flex items-center gap-2 text-xs ${
                              task.is_active
                                ? "text-[#39E875]"
                                : "text-white/35"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                task.is_active
                                  ? "bg-[#39E875]"
                                  : "bg-white/30"
                              }`}
                            />
                            {task.is_active ? "Активна" : "Отключена"}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </aside>

              <section className="min-w-0 rounded-2xl border border-[#5B9FE8]/20 bg-[#0A1B3B]/95 p-5 shadow-[0_12px_32px_rgba(0,12,35,0.2)] sm:p-7">
                {currentTask ? (
                  <>
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                      <div>
                        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#55A4FE]">
                          {round === 1 ? "Первый" : "Второй"} тур / Зона{" "}
                          {selectedZone}
                        </p>

                        <h2 className="mt-1 text-2xl font-black">
                          Редактор задания
                        </h2>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewOpen(true)}
                          className="rounded-xl border border-[#55A4FE]/30 bg-[#55A4FE]/10 px-4 py-3 text-sm font-bold text-[#8CC5FF] transition hover:bg-[#55A4FE]/20"
                        >
                          <span className="mr-2">◉</span>
                          Предпросмотр
                        </button>

                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-white/80">
                          <input
                            type="checkbox"
                            checked={currentTask.is_active}
                            onChange={(event) =>
                              round === 1
                                ? updateRound1Task(
                                    "is_active",
                                    event.target.checked
                                  )
                                : updateRound2Task(
                                    "is_active",
                                    event.target.checked
                                  )
                            }
                            className="h-4 w-4 accent-[#55A4FE]"
                          />
                          Зона активна
                        </label>
                      </div>
                    </div>

                    <div className="space-y-5">
                      <div>
                        <label className="mb-2 block text-sm font-bold text-white/65">
                          Название задания
                        </label>

                        <input
                          value={currentTask.title}
                          onChange={(event) =>
                            round === 1
                              ? updateRound1Task("title", event.target.value)
                              : updateRound2Task("title", event.target.value)
                          }
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-sm font-bold text-white/65">
                          Описание задания
                        </label>

                        <textarea
                          rows={4}
                          value={currentTask.description ?? ""}
                          onChange={(event) =>
                            round === 1
                              ? updateRound1Task(
                                  "description",
                                  event.target.value
                                )
                              : updateRound2Task(
                                  "description",
                                  event.target.value
                                )
                          }
                          className={`${inputClass} resize-y`}
                        />
                        <p className="mt-2 text-xs text-white/35">
                          Необязательное поле. Можно оставить пустым.
                        </p>
                      </div>

                      <div className="border-t border-white/10 pt-5">
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-black">
                              Вопросы и правильные ответы
                            </h3>
                            <p className="mt-1 text-sm text-white/40">
                              Количество вопросов можно менять.
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={addQuestion}
                            className="rounded-xl border border-[#55A4FE]/25 bg-[#55A4FE]/[0.08] px-4 py-2.5 text-sm font-bold text-[#72B5FF] transition-colors hover:bg-[#55A4FE]/15"
                          >
                            + Добавить вопрос
                          </button>
                        </div>

                        <div className="space-y-4">
                          {currentTask.questions.map(
                            (question, index) => (
                              <div
                                key={question.id}
                                className="rounded-xl border border-white/10 bg-[#07172F]/80 p-4 sm:p-5"
                              >
                                <div className="mb-4 flex items-center justify-between">
                                  <h4 className="font-bold text-white">
                                    <span className="mr-2 text-[#55A4FE]">
                                      {String(index + 1).padStart(2, "0")}
                                    </span>
                                    Вопрос {index + 1}
                                  </h4>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeQuestion(question.id)
                                    }
                                    disabled={
                                      currentTask.questions.length <= 1
                                    }
                                    className="rounded-lg px-3 py-1.5 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-30"
                                  >
                                    Удалить
                                  </button>
                                </div>

                                <label className="mb-2 block text-sm text-white/60">
                                  Формулировка вопроса
                                </label>

                                <textarea
                                  rows={3}
                                  value={question.prompt}
                                  onChange={(event) =>
                                    updateQuestion(
                                      question.id,
                                      "prompt",
                                      event.target.value
                                    )
                                  }
                                  className={`${smallInputClass} mb-4 resize-y`}
                                />

                                <label className="mb-2 block text-sm text-white/60">
                                  Подсказка в поле ответа
                                </label>

                                <input
                                  value={question.placeholder}
                                  onChange={(event) =>
                                    updateQuestion(
                                      question.id,
                                      "placeholder",
                                      event.target.value
                                    )
                                  }
                                  className={`${smallInputClass} mb-4`}
                                />

                                <label className="mb-2 block text-sm font-bold text-white/65">
                                  Правильный ответ
                                </label>

                                <input
                                  value={
                                    currentAnswers[
                                      `${selectedZone}_${question.id}`
                                    ] ?? ""
                                  }
                                  onChange={(event) =>
                                    updateAnswer(
                                      question.id,
                                      event.target.value
                                    )
                                  }
                                  className={smallInputClass}
                                />
                              </div>
                            )
                          )}
                        </div>
                      </div>

                      {round === 2 && currentRound2Task && (
                        <div className="border-t border-white/10 pt-6">
                          <div className="mb-5">
                            <h3 className="text-lg font-black">
                              Содержимое задания
                            </h3>
                            <p className="mt-1 text-sm text-white/40">
                              Добавляй и располагай блоки в нужном порядке.
                            </p>
                          </div>

                          <div className="mb-5 flex flex-wrap gap-2">
                            {(
                              [
                                ["text", "＋ Текст"],
                                ["table", "＋ Таблица"],
                                ["formula", "＋ Формула"],
                                ["list", "＋ Список"],
                                ["note", "＋ Примечание"],
                              ] as [ContentBlock["type"], string][]
                            ).map(([type, label]) => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => addContentBlock(type)}
                                className="rounded-lg border border-[#55A4FE]/25 bg-[#55A4FE]/[0.07] px-3 py-2 text-xs font-bold text-[#72B5FF] transition-colors hover:bg-[#55A4FE]/15"
                              >
                                {label}
                              </button>
                            ))}
                          </div>

                          {currentRound2Task.content.length === 0 && (
                            <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-white/35">
                              Пока нет блоков. Добавь текст, таблицу, формулу, список или примечание.
                            </div>
                          )}

                          <div className="space-y-4">
                            {currentRound2Task.content.map(
                              (block, index) => (
                                <div
                                  key={`${index}_${block.type}`}
                                  className="rounded-xl border border-white/10 bg-[#07172F]/80 p-4"
                                >
                                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-sm font-bold text-[#72B5FF]">
                                      Блок {index + 1}:{" "}
                                      {block.type === "text"
                                        ? "Текст"
                                        : block.type === "table"
                                          ? "Таблица"
                                          : block.type === "formula"
                                            ? "Формула"
                                            : block.type === "list"
                                              ? "Список"
                                              : "Примечание"}
                                    </span>

                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          moveContentBlock(index, -1)
                                        }
                                        disabled={index === 0}
                                        className="rounded-md px-2 py-1 text-xs text-white/60 hover:bg-white/10 disabled:opacity-20"
                                        title="Переместить вверх"
                                      >
                                        ↑
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          moveContentBlock(index, 1)
                                        }
                                        disabled={
                                          index ===
                                          currentRound2Task.content.length - 1
                                        }
                                        className="rounded-md px-2 py-1 text-xs text-white/60 hover:bg-white/10 disabled:opacity-20"
                                        title="Переместить вниз"
                                      >
                                        ↓
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          removeContentBlock(index)
                                        }
                                        className="rounded-md px-2 py-1 text-xs font-semibold text-red-400 hover:bg-red-500/10"
                                      >
                                        Удалить
                                      </button>
                                    </div>
                                  </div>

                                  {(block.type === "text" ||
                                    block.type === "note") && (
                                    <textarea
                                      rows={4}
                                      value={block.text}
                                      onChange={(event) =>
                                        updateContent(index, {
                                          ...block,
                                          text: event.target.value,
                                        })
                                      }
                                      placeholder={
                                        block.type === "note"
                                          ? "Текст примечания..."
                                          : "Текст задания..."
                                      }
                                      className={`${smallInputClass} resize-y`}
                                    />
                                  )}

                                  {block.type === "formula" && (
                                    <div>
                                      <label className="mb-2 block text-xs text-white/50">
                                        Формула или математическое выражение
                                      </label>
                                      <input
                                        value={block.formula}
                                        onChange={(event) =>
                                          updateContent(index, {
                                            ...block,
                                            formula: event.target.value,
                                          })
                                        }
                                        placeholder="Например: F(n) = n · F(n + 1)"
                                        className={smallInputClass}
                                      />
                                    </div>
                                  )}

                                  {block.type === "list" && (
                                    <div className="space-y-2">
                                      {block.items.map((item, itemIndex) => (
                                        <div
                                          key={itemIndex}
                                          className="flex gap-2"
                                        >
                                          <input
                                            value={item}
                                            onChange={(event) => {
                                              const items = [...block.items];
                                              items[itemIndex] =
                                                event.target.value;
                                              updateContent(index, {
                                                ...block,
                                                items,
                                              });
                                            }}
                                            placeholder={`Элемент ${itemIndex + 1}`}
                                            className={smallInputClass}
                                          />

                                          <button
                                            type="button"
                                            disabled={block.items.length <= 1}
                                            onClick={() =>
                                              updateContent(index, {
                                                ...block,
                                                items: block.items.filter(
                                                  (_, i) => i !== itemIndex
                                                ),
                                              })
                                            }
                                            className="rounded-lg px-3 text-red-400 hover:bg-red-500/10 disabled:opacity-20"
                                          >
                                            ×
                                          </button>
                                        </div>
                                      ))}

                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateContent(index, {
                                            ...block,
                                            items: [...block.items, ""],
                                          })
                                        }
                                        className="mt-2 text-xs font-bold text-[#72B5FF] hover:text-white"
                                      >
                                        + Добавить элемент
                                      </button>
                                    </div>
                                  )}

                                  {block.type === "table" && (
                                    <TableBlockEditor
                                      block={block}
                                      onChange={(updatedBlock) =>
                                        updateContent(index, updatedBlock)
                                      }
                                    />
                                  )}
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      )}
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

                    <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-white/10 pt-5">
                      <button
                        type="button"
                        onClick={() => router.push("/admin")}
                        className="rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-bold text-white/65 transition-colors hover:bg-white/[0.08] hover:text-white"
                      >
                        Назад
                      </button>

                      <button
                        type="button"
                        onClick={saveTask}
                        disabled={saving}
                        className="rounded-xl bg-[#087CE8] px-7 py-3 text-sm font-black text-white transition-colors hover:bg-[#0069CE] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {saving ? "Сохранение..." : "СОХРАНИТЬ ИЗМЕНЕНИЯ"}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-8 text-center text-white/50">
                    Для этой зоны нет записи в таблице заданий. Проверь, что в Supabase созданы все пять зон выбранного тура.
                  </div>
                )}
              </section>
            </div>
          )}

          <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-white/30">
            <span>ChipaGame Administration</span>
            <span>Control Center</span>
          </div>
        </div>
      </main>

      <Footer />

      <TaskPreview
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        mode={
          isBlitz ? "blitz" : round === 1 ? "round1" : "round2"
        }
        title={currentTask?.title}
        description={currentTask?.description}
        questions={currentTask?.questions}
        content={round === 2 ? currentRound2Task?.content : []}
        blitzQuestions={previewBlitzQuestions}
        zone={selectedZone}
      />
    </>
  );
}
