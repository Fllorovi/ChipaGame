
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zones } from "./zones";
import { computeWaterLevel } from "./constants";
import Timer from "./components/Timer";
import ProgressBar from "./components/ProgressBar";
import MechanismBackground from "./components/MechanismBackground";
import MechanismWidget from "./components/MechanismWidget";
import MechanismStage from "./components/MechanismStage";
import DialogueModal from "./components/DialogueModal";
import TaskModal, { type ZoneTask } from "./components/TaskModal";
import ZoneBackground from "./components/ZoneBackground";
import GameStyles from "./components/GameStyles";
import EndEarlyButton from "../round1/components/EndEarlyButton";

type SavedAnswer = {
  zone_id: number;
  selected_option: string;
  is_correct: boolean;
};

type RoundTwoTask = ZoneTask & {
  zone_id: number;
  is_active: boolean;
};

export default function RoundTwoPage() {
  const router = useRouter();

  const [selectedZone, setSelectedZone] = useState<number | null>(null);
  const [unlockedZones, setUnlockedZones] = useState<number[]>([]);
  const [completedZones, setCompletedZones] = useState<number[]>([]);
  const [failedZones, setFailedZones] = useState<number[]>([]);
  const [isEndingEarly, setIsEndingEarly] = useState(false);

  const [tasksByZone, setTasksByZone] = useState<
    Record<number, RoundTwoTask>
  >({});

  const [modalState, setModalState] = useState<
    "none" | "dialogue" | "task"
  >("none");

  const [dialoguePhase, setDialoguePhase] = useState<"intro" | "post">(
    "intro"
  );
  const [dialogueIndex, setDialogueIndex] = useState(0);

  const [answerStatus, setAnswerStatus] = useState<
    "idle" | "wrong" | "correct"
  >("idle");

  const [waterLevel, setWaterLevel] = useState(computeWaterLevel(0, 0));

  const [isLoadingProgress, setIsLoadingProgress] = useState(true);
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Время окончания второго тура, полученное из базы данных
  const [round2EndsAt, setRound2EndsAt] = useState<string | null>(null);

  // Флаг загрузки серверного времени
  const [isTimerLoaded, setIsTimerLoaded] = useState(false);

  // Оставшееся время вычисляется по общей дате окончания тура
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (!round2EndsAt) return;

    const endTime = new Date(round2EndsAt).getTime();

    // Обновляем таймер относительно серверного времени окончания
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
  }, [round2EndsAt]);

  const timeUp =
    isTimerLoaded &&
    round2EndsAt !== null &&
    secondsLeft === 0;

  // После окончания общего времени переводим команду на страницу рейтинга
  useEffect(() => {
    if (timeUp) {
      router.replace("/rating");
    }
  }, [timeUp, router]);

  const activeZone =
    selectedZone !== null ? zones[selectedZone] : null;

  const activeTask = activeZone
    ? tasksByZone[activeZone.id]
    : null;

  const activeZoneIndexes = zones
    .map((zone, index) =>
      tasksByZone[zone.id]?.is_active ? index : -1
    )
    .filter((index) => index !== -1);

  const nextActiveZoneIndex = (currentIndex: number) => {
    return activeZoneIndexes.find(
      (index) => index > currentIndex
    );
  };

  useEffect(() => {
    async function loadProgress() {
      try {
        // Загружаем задания и сохранённые ответы
        const response = await fetch("/api/round2/progress");

        const data = await response.json();

        // Если второй тур завершён, сразу отправляем команду на рейтинг
        if (
          response.status === 410 &&
          data.error === "ROUND2_FINISHED"
        ) {
          router.replace("/rating");
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.error ?? "Не удалось загрузить данные второго раунда"
          );
        }

        const loadedTasks: RoundTwoTask[] = data.tasks ?? [];
        const answers: SavedAnswer[] = data.answers ?? [];

        const taskMap: Record<number, RoundTwoTask> = {};

        for (const task of loadedTasks) {
          taskMap[task.zone_id] = task;
        }

        setTasksByZone(taskMap);

        const activeIndexes = zones
          .map((zone, index) =>
            taskMap[zone.id]?.is_active ? index : -1
          )
          .filter((index) => index !== -1);

        const activeZoneIds = new Set(
          activeIndexes.map((index) => zones[index].id)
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

        const answeredIndexes = activeAnswers.map(
          (answer) => answer.zone_id - 1
        );

        const unlocked = new Set<number>();

        if (activeIndexes.length > 0) {
          unlocked.add(activeIndexes[0]);
        }

        for (const answeredIndex of answeredIndexes) {
          const nextIndex = activeIndexes.find(
            (index) => index > answeredIndex
          );

          if (nextIndex !== undefined) {
            unlocked.add(nextIndex);
          }
        }

        setCompletedZones(completed);
        setFailedZones(failed);
        setUnlockedZones(Array.from(unlocked));

        setWaterLevel(
          computeWaterLevel(completed.length, failed.length)
        );

        // Получаем общее время окончания второго тура
        const timerResponse = await fetch("/api/round2/start", {
          method: "POST",
        });

        const timerData = await timerResponse.json();

        // Если тур завершился между двумя запросами, отправляем команду на рейтинг
        if (
          timerResponse.status === 409 &&
          timerData.error === "ROUND2_NOT_AVAILABLE"
        ) {
          router.replace("/rating");
          return;
        }

        if (!timerResponse.ok) {
          throw new Error(
            timerData.error ?? "Не удалось запустить второй тур"
          );
        }

        if (!timerData.startedAt || !timerData.endsAt) {
          throw new Error("Не удалось получить время второго тура");
        }

        setRound2EndsAt(timerData.endsAt);
      } catch (error) {
        console.error("Ошибка загрузки второго раунда:", error);

        setApiError(
          error instanceof Error
            ? error.message
            : "Не удалось загрузить игру"
        );
      } finally {
        setIsTimerLoaded(true);
        setIsLoadingProgress(false);
      }
    }

    loadProgress();
  }, [router]);

  const handleZoneClick = (index: number) => {
    const zone = zones[index];
    const task = tasksByZone[zone.id];

    if (
      timeUp ||
      isLoadingProgress ||
      !task ||
      !task.is_active ||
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
      setDialogueIndex((previous) => previous + 1);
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

  const handleCheckAnswer = async (
    answers: Record<string, string>
  ) => {
    if (
      !activeZone ||
      !activeTask ||
      selectedZone === null ||
      isSubmittingAnswer
    ) {
      return;
    }

    setIsSubmittingAnswer(true);
    setApiError(null);

    try {
      const response = await fetch("/api/round2/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          zoneId: activeZone.id,
          answers,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ?? "Не удалось сохранить ответ"
        );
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

      const nextIndex = nextActiveZoneIndex(selectedZone);

      if (nextIndex !== undefined) {
        setUnlockedZones((previous) =>
          previous.includes(nextIndex)
            ? previous
            : [...previous, nextIndex]
        );
      }
    } catch (error) {
      setApiError(
        error instanceof Error
          ? error.message
          : "Не удалось отправить ответ"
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

  const handleEndEarly = async () => {
  if (isEndingEarly) return;

  setIsEndingEarly(true);
  setApiError(null);

  try {
    // Сохраняем индивидуальное завершение второго тура
    const response = await fetch("/api/round2/finish", {
      method: "POST",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error ?? "Не удалось завершить второй тур"
      );
    }

    // Переводим только текущую команду на страницу рейтинга
    router.replace("/rating");
  } catch (error) {
    setApiError(
      error instanceof Error
        ? error.message
        : "Не удалось завершить второй тур"
    );

    setIsEndingEarly(false);
  }
};

  const currentDialogues = getDialoguesForPhase();

  return (
    <main className="mechanism-map">
      <EndEarlyButton onConfirm={handleEndEarly} />

      {isLoadingProgress && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0a0e14]">
          <div className="text-center">
            <div className="mb-4 text-lg font-bold text-[#d4af37]">
              Запуск механизма...
            </div>

            <div className="mx-auto h-2 w-48 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#d4af37]" />
            </div>
          </div>
        </div>
      )}

      {apiError && (
        <div className="fixed left-1/2 top-5 z-[90] w-[calc(100%-32px)] max-w-xl -translate-x-1/2 rounded-xl border border-red-500/40 bg-red-950/95 px-5 py-3 text-center text-sm text-red-200 shadow-xl">
          {apiError}
        </div>
      )}

      <Timer secondsLeft={secondsLeft ?? 0} />

      <ProgressBar
        completed={completedZones.length}
        total={activeZoneIndexes.length}
      />

      <MechanismWidget waterLevel={waterLevel} />

      <MechanismBackground />

      <MechanismStage
        zones={zones}
        unlockedZones={unlockedZones}
        completedZones={completedZones}
        failedZones={failedZones}
        disabled={isLoadingProgress || timeUp}
        onZoneClick={handleZoneClick}
      />

      <div className="map-footer">
        <span>МЕХАНИЧЕСКОЕ ЯДРО</span>
        <span>СИСТЕМА СТАБИЛИЗАЦИИ / ONLINE</span>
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

      {modalState === "task" && activeZone && activeTask && (
        <TaskModal
          task={activeTask}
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
