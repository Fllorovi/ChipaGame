
"use client";

import { useEffect, useMemo, useState } from "react";
import { zones } from "./zones";
import { tasks } from "./tasks";
import { computeWaterLevel } from "./constants";
import Timer from "./components/Timer";
import ProgressBar from "./components/ProgressBar";
import OceanBackground from "./components/OceanBackground";
import IslandWidget from "./components/IslandWidget";
import IslandStage from "./components/IslandStage";
import DialogueModal from "./components/DialogueModal";
import TaskModal from "./components/TaskModal";
import ZoneBackground from "./components/ZoneBackground";
import GameStyles from "./components/GameStyles";
import EndEarlyButton from "./components/EndEarlyButton";

type SavedAnswer = {
  zone_id: number;
  selected_option: string;
  is_correct: boolean;
};

type DatabaseQuestion = {
  id: string;
  prompt?: string;
  placeholder?: string;
};

type DatabaseTask = {
  zone_id: number;
  title: string;
  description: string;
  questions: DatabaseQuestion[];
  is_active: boolean;
};

export default function RoundOnePage() {
  const [selectedZone, setSelectedZone] = useState<number | null>(null);

  const [databaseTasks, setDatabaseTasks] = useState<
    Record<number, DatabaseTask>
  >({});

  const [unlockedZones, setUnlockedZones] = useState<number[]>([]);
  const [completedZones, setCompletedZones] = useState<number[]>([]);
  const [failedZones, setFailedZones] = useState<number[]>([]);

  const [modalState, setModalState] = useState<
    "none" | "dialogue" | "task"
  >("none");

  const [dialoguePhase, setDialoguePhase] = useState<
    "intro" | "post"
  >("intro");

  const [dialogueIndex, setDialogueIndex] = useState(0);

  const [answerStatus, setAnswerStatus] = useState<
    "idle" | "wrong" | "correct"
  >("idle");

  const [waterLevel, setWaterLevel] = useState(computeWaterLevel(0, 0));

  const [isLoadingProgress, setIsLoadingProgress] = useState(true);
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [isEndingEarly, setIsEndingEarly] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [round1EndsAt, setRound1EndsAt] = useState<string | null>(null);
  const [isTimerLoaded, setIsTimerLoaded] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  // Активные задания из Supabase
  const activeZones = useMemo(
    () =>
      zones.filter((zone) => databaseTasks[zone.id]?.is_active),
    [databaseTasks]
  );

  // Сопоставляем реальные задания из БД с неизменной картой и диалогами
  const activeZone =
    selectedZone !== null ? zones[selectedZone] : null;

  const activeTask =
    activeZone !== null
      ? databaseTasks[activeZone.id]
      : null;

  const taskForModal = activeTask
  ? {
      title: activeTask.title,
      description: activeTask.description,
      inputs: activeTask.questions.map((question, index) => ({
        id: question.id,
        prompt:
          question.prompt ||
          question.placeholder ||
          `Задание ${index + 1}`,
        placeholder: "",
        correctAnswer: "",
      })),
    }
  : null;

  // Загрузка заданий, прогресса и запуск общего таймера
  useEffect(() => {
    async function initializeRound() {
      try {
        // Сначала загружаем задания из базы
        const tasksResponse = await fetch("/api/round1/tasks");
        const tasksData = await tasksResponse.json();

        if (!tasksResponse.ok) {
          throw new Error(
            tasksData.error || "Не удалось загрузить задания"
          );
        }

        const taskMap: Record<number, DatabaseTask> = {};

        for (const task of tasksData.tasks ?? []) {
          if (
            Number.isInteger(task.zone_id) &&
            Array.isArray(task.questions)
          ) {
            taskMap[task.zone_id] = task;
          }
        }

        const activeTaskCount = zones.filter(
          (zone) => taskMap[zone.id]?.is_active
        ).length;

        if (activeTaskCount === 0) {
          throw new Error("В первом туре нет активных заданий");
        }

        setDatabaseTasks(taskMap);

        // Загружаем сохранённый прогресс команды
        const progressResponse = await fetch("/api/round1/progress");
        const progressData = await progressResponse.json();

        if (!progressResponse.ok) {
          throw new Error(
            progressData.error || "Не удалось загрузить прогресс"
          );
        }

        if (progressData.finished) {
          setIsRedirecting(true);
          window.location.replace("/rating");
          return;
        }

        const answers: SavedAnswer[] = progressData.answers ?? [];

        const activeZoneIds = new Set(
          zones
            .filter((zone) => taskMap[zone.id]?.is_active)
            .map((zone) => zone.id)
        );

        const activeAnswers = answers.filter((answer) =>
          activeZoneIds.has(answer.zone_id)
        );

        const completed = activeAnswers
          .filter((answer) => answer.is_correct)
          .map((answer) => answer.zone_id - 1);

        const failed = activeAnswers
          .filter((answer) => !answer.is_correct)
          .map((answer) => answer.zone_id - 1);

        const firstActiveIndex = zones.findIndex(
          (zone) => taskMap[zone.id]?.is_active
        );

        const unlocked = new Set<number>();

        if (firstActiveIndex !== -1) {
          unlocked.add(firstActiveIndex);
        }

        // Открываем следующую активную зону после уже отвеченных
        for (const answer of activeAnswers) {
          const answeredIndex = answer.zone_id - 1;

          const nextActiveIndex = zones.findIndex(
            (zone, index) =>
              index > answeredIndex && taskMap[zone.id]?.is_active
          );

          if (nextActiveIndex !== -1) {
            unlocked.add(nextActiveIndex);
          }
        }

        setCompletedZones(completed);
        setFailedZones(failed);
        setUnlockedZones(Array.from(unlocked));

        setWaterLevel(
          computeWaterLevel(completed.length, failed.length)
        );

        // Получаем время общего первого тура
        const timerResponse = await fetch("/api/round1/start", {
          method: "POST",
        });

        const timerData = await timerResponse.json();

        if (!timerResponse.ok) {
          if (
            timerData.error === "ROUND1_NOT_AVAILABLE" ||
            timerData.error === "ROUND1_ALREADY_FINISHED"
          ) {
            setIsRedirecting(true);
            window.location.replace("/rating");
            return;
          }

          throw new Error(
            timerData.error ||
              "Не удалось получить время первого тура"
          );
        }

        if (!timerData.startedAt || !timerData.endsAt) {
          throw new Error(
            "Сервер не вернул время начала и окончания тура"
          );
        }

        setRound1EndsAt(timerData.endsAt);
      } catch (error) {
        console.error("Ошибка загрузки первого тура:", error);

        setApiError(
          error instanceof Error
            ? error.message
            : "Не удалось загрузить первый тур"
        );
      } finally {
        setIsLoadingProgress(false);
        setIsTimerLoaded(true);
      }
    }

    void initializeRound();
  }, []);

  // Обновление общего таймера
  useEffect(() => {
    if (!round1EndsAt) return;

    const endTime = new Date(round1EndsAt).getTime();

    function updateTimer() {
      const remaining = Math.max(
        0,
        Math.ceil((endTime - Date.now()) / 1000)
      );

      setSecondsLeft(remaining);
    }

    updateTimer();

    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [round1EndsAt]);

  const timeUp =
    isTimerLoaded &&
    round1EndsAt !== null &&
    secondsLeft === 0;

  useEffect(() => {
    if (timeUp) {
      window.location.replace("/rating");
    }
  }, [timeUp]);

  const handleZoneClick = (index: number) => {
    const zone = zones[index];
    const task = zone ? databaseTasks[zone.id] : null;

    if (
      timeUp ||
      isLoadingProgress ||
      isEndingEarly ||
      !task?.is_active ||
      !unlockedZones.includes(index) ||
      completedZones.includes(index) ||
      failedZones.includes(index)
    ) {
      return;
    }

    setSelectedZone(index);
    setDialoguePhase("intro");
    setModalState("dialogue");
    setDialogueIndex(0);
    setAnswerStatus("idle");
    setApiError(null);
  };

  const getDialoguesForPhase = () => {
    if (!activeZone) return [];

    if (dialoguePhase === "intro") {
      return activeZone.dialogues;
    }

    return answerStatus === "correct"
      ? activeZone.successDialogues
      : activeZone.failureDialogues;
  };

  const handleNextDialogue = () => {
    if (!activeZone) return;

    const currentDialogues = getDialoguesForPhase();

    if (dialogueIndex < currentDialogues.length - 1) {
      setDialogueIndex((prev) => prev + 1);
      return;
    }

    if (dialoguePhase === "intro") {
      setModalState("task");
      setAnswerStatus("idle");
    } else {
      setModalState("none");
      setSelectedZone(null);
      setAnswerStatus("idle");
    }
  };

  // Проверка любого количества ответов
  const handleCheckAnswer = async (
    answers: Record<string, string>
  ) => {
    if (
      !activeZone ||
      !activeTask ||
      selectedZone === null ||
      isSubmittingAnswer ||
      isEndingEarly ||
      timeUp
    ) {
      return;
    }

    setIsSubmittingAnswer(true);
    setApiError(null);

    try {
      const inputs = activeTask.questions;

      if (inputs.length === 0) {
        throw new Error("В задании нет вопросов");
      }

      const cleanAnswers: Record<string, string> = {};

      for (const input of inputs) {
        const answer = (answers[input.id] || "").trim();

        if (!answer) {
          setApiError("Заполни все поля ответа");
          return;
        }

        cleanAnswers[input.id] = answer;
      }

      const response = await fetch("/api/round1/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          zoneId: activeZone.id,
          answers: cleanAnswers,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (
          response.status === 403 &&
          data.error ===
            "Вы уже завершили участие в первом туре"
        ) {
          setIsRedirecting(true);
          window.location.replace("/rating");
          return;
        }

        throw new Error(
          data.error || "Не удалось проверить ответ"
        );
      }

      if (typeof data.is_correct !== "boolean") {
        throw new Error("Сервер вернул некорректный результат");
      }

      const isCorrect = data.is_correct;

      setAnswerStatus(isCorrect ? "correct" : "wrong");

      const nextCompleted = isCorrect
        ? Array.from(new Set([...completedZones, selectedZone]))
        : completedZones;

      const nextFailed = !isCorrect
        ? Array.from(new Set([...failedZones, selectedZone]))
        : failedZones;

      setCompletedZones(nextCompleted);
      setFailedZones(nextFailed);

      setWaterLevel(
        computeWaterLevel(
          nextCompleted.length,
          nextFailed.length
        )
      );

      // Открываем следующую активную зону, а не следующую по индексу
      const nextActiveIndex = zones.findIndex(
        (zone, index) =>
          index > selectedZone &&
          databaseTasks[zone.id]?.is_active
      );

      if (nextActiveIndex !== -1) {
        setUnlockedZones((prev) =>
          prev.includes(nextActiveIndex)
            ? prev
            : [...prev, nextActiveIndex]
        );
      }
    } catch (error) {
      console.error("Round 1 answer error:", error);

      setApiError(
        error instanceof Error
          ? error.message
          : "Ошибка при проверке ответов"
      );
    } finally {
      setIsSubmittingAnswer(false);
    }
  };

  const handleProceedAfterAnswer = () => {
    setDialoguePhase("post");
    setModalState("dialogue");
    setDialogueIndex(0);
  };

  // Индивидуальное завершение первого тура
  const handleEndEarly = async () => {
    if (isEndingEarly || timeUp || isRedirecting) {
      return;
    }

    setIsEndingEarly(true);
    setApiError(null);

    try {
      const response = await fetch("/api/round1/finish", {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Не удалось завершить участие в туре"
        );
      }

      if (!data.success || !data.finishedAt) {
        throw new Error(
          "Сервер не подтвердил завершение участия"
        );
      }

      setIsRedirecting(true);
      window.location.replace("/rating");
    } catch (error) {
      console.error("Round 1 finish error:", error);

      setApiError(
        error instanceof Error
          ? error.message
          : "Ошибка при завершении тура"
      );

      setIsEndingEarly(false);
    }
  };

  const currentDialogues = getDialoguesForPhase();

  if (isRedirecting) {
    return (
      <main className="island-map flex min-h-screen items-center justify-center">
        <div className="text-center text-[#69caff]">
          Переход к рейтингу...
        </div>
      </main>
    );
  }

  return (
    <main className="island-map">
      <EndEarlyButton
        onConfirm={handleEndEarly}
        disabled={
          isEndingEarly ||
          isRedirecting ||
          timeUp ||
          isLoadingProgress
        }
      />

      {isLoadingProgress && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#03172c]">
          <div className="text-center">
            <div className="mb-4 text-lg font-bold text-[#69caff]">
              Загрузка игрового прогресса...
            </div>

            <div className="mx-auto h-2 w-48 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#55A4FE]" />
            </div>
          </div>
        </div>
      )}

      {apiError && (
        <div className="fixed left-1/2 top-5 z-[90] w-[calc(100%-32px)] max-w-xl -translate-x-1/2 rounded-xl border border-red-500/40 bg-red-950/95 px-5 py-3 text-center text-sm text-red-200 shadow-xl">
          {apiError}
        </div>
      )}

      <Timer endsAt={round1EndsAt} />

      <ProgressBar
        completed={completedZones.length}
        total={activeZones.length}
      />

      <IslandWidget waterLevel={waterLevel} />
      <OceanBackground />

      <IslandStage
        zones={zones}
        unlockedZones={unlockedZones}
        completedZones={completedZones}
        failedZones={failedZones}
        disabled={isLoadingProgress || timeUp || isEndingEarly}
        onZoneClick={handleZoneClick}
      />

      <div className="map-footer">
        <span>ОСТРОВНОЙ КОМПЛЕКС</span>
        <span>СИСТЕМА НАВИГАЦИИ / ONLINE</span>
      </div>

      {activeZone && (
        <ZoneBackground taskId={activeZone.id} />
      )}

      {modalState === "dialogue" && activeZone && (
        <DialogueModal
          dialogues={currentDialogues}
          dialogueIndex={dialogueIndex}
          dialoguePhase={dialoguePhase}
          answerStatus={answerStatus}
          onNext={handleNextDialogue}
        />
      )}

      {modalState === "task" &&
        activeZone &&
        taskForModal && (
          <TaskModal
            task={taskForModal}
            answerStatus={answerStatus}
            isSubmitting={isSubmittingAnswer}
            apiError={apiError}
            onCheck={handleCheckAnswer}
            onProceed={handleProceedAfterAnswer}
          />
        )}

      <GameStyles />
    </main>
  );
}
