
"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import GameStyles from "./GameStyles";

type BlitzQuestion = {
  id: number;
  question: string;
};

type BlitzAnswer = {
  question_id: number;
  answer: string;
};

const DEFAULT_BLITZ_TIME_LIMIT = 300;

function formatTime(sec: number) {
  const safeSec = Math.max(0, sec);
  const m = Math.floor(safeSec / 60);
  const s = safeSec % 60;

  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function RoundBlitzPage() {
  const router = useRouter();

  const [questions, setQuestions] = useState<BlitzQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [currentQuestion, setCurrentQuestion] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isExpired, setIsExpired] = useState(false);

  const [timeLimitSeconds, setTimeLimitSeconds] = useState(
    DEFAULT_BLITZ_TIME_LIMIT
  );
  const [remainingSeconds, setRemainingSeconds] = useState(
    DEFAULT_BLITZ_TIME_LIMIT
  );
  const [deadline, setDeadline] = useState<number | null>(null);

  const [finalTime, setFinalTime] = useState(0);
  const [score, setScore] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  const expirationAttempted = useRef(false);

  // Загружаем существующую сессию.
  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      try {
        const response = await fetch("/api/blitz/start", {
          method: "POST",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Не удалось загрузить блиц");
        }

        if (cancelled) return;

        const loadedQuestions: BlitzQuestion[] = data.questions ?? [];

        if (loadedQuestions.length === 0) {
          throw new Error("В блице пока нет активных вопросов");
        }

        const serverTimeLimit = Number(data.time_limit_seconds);

        const loadedTimeLimit =
          Number.isFinite(serverTimeLimit) && serverTimeLimit > 0
            ? Math.floor(serverTimeLimit)
            : DEFAULT_BLITZ_TIME_LIMIT;

        setQuestions(loadedQuestions);
        setTimeLimitSeconds(loadedTimeLimit);

        if (data.completed) {
          setScore(data.score ?? 0);
          setFinalTime(data.elapsed_seconds ?? 0);
          setIsExpired(data.expired === true);
          setIsFinished(true);
          return;
        }

        const startedAt = data.started_at
          ? new Date(data.started_at).getTime()
          : Date.now() - (data.elapsed_seconds ?? 0) * 1000;

        const sessionDeadline =
          startedAt + loadedTimeLimit * 1000;

        const remaining = Math.max(
          0,
          Math.ceil((sessionDeadline - Date.now()) / 1000)
        );

        setDeadline(sessionDeadline);
        setRemainingSeconds(remaining);
        setFinalTime(data.elapsed_seconds ?? 0);
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Не удалось подключиться к серверу"
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    loadSession();

    return () => {
      cancelled = true;
    };
  }, []);

  // Обратный отсчёт по времени начала, зафиксированному сервером.
  useEffect(() => {
    if (deadline === null || isFinished) return;

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.ceil((deadline - Date.now()) / 1000)
      );

      setRemainingSeconds(remaining);
    };

    updateTimer();

    const interval = window.setInterval(updateTimer, 250);

    return () => {
      window.clearInterval(interval);
    };
  }, [deadline, isFinished]);

  // Просим сервер завершить просроченную попытку.
  const expireSession = useCallback(async () => {
    if (expirationAttempted.current || isFinished) return;

    expirationAttempted.current = true;
    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/blitz/start", {
        method: "POST",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось завершить блиц");
      }

      if (!data.completed) {
        throw new Error(
          "Сервер пока не подтвердил завершение блица. Попробуйте ещё раз."
        );
      }

      setScore(data.score ?? 0);
      setFinalTime(data.elapsed_seconds ?? timeLimitSeconds);
      setIsExpired(data.expired === true);
      setIsFinished(true);
    } catch (error) {
      expirationAttempted.current = false;

      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Не удалось завершить блиц"
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [isFinished, timeLimitSeconds]);

  // При достижении нуля завершаем попытку через сервер.
  useEffect(() => {
    if (
      isLoading ||
      isFinished ||
      remainingSeconds > 0 ||
      deadline === null
    ) {
      return;
    }

    expireSession();
  }, [
    isLoading,
    isFinished,
    remainingSeconds,
    deadline,
    expireSession,
  ]);

  const handleAnswerChange = (value: string) => {
    const question = questions[currentQuestion];

    if (!question || remainingSeconds <= 0 || isSubmitting) return;

    setAnswers((prev) => ({
      ...prev,
      [question.id]: value,
    }));
  };

  const handleSubmit = async () => {
    if (
      isSubmitting ||
      isFinished ||
      remainingSeconds <= 0
    ) {
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const preparedAnswers: BlitzAnswer[] = questions.map((question) => ({
        question_id: question.id,
        answer: answers[question.id] ?? "",
      }));

      const response = await fetch("/api/blitz/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          answers: preparedAnswers,
          elapsedSeconds: timeLimitSeconds - remainingSeconds,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось отправить ответы");
      }

      setScore(data.score ?? 0);
      setFinalTime(data.elapsed_seconds ?? 0);
      setIsExpired(data.expired === true);
      setIsFinished(true);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Ошибка отправки ответов"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = () => {
    const question = questions[currentQuestion];

    if (
      !question ||
      !answers[question.id]?.trim() ||
      isSubmitting ||
      remainingSeconds <= 0
    ) {
      return;
    }

    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion((prev) => prev + 1);
    } else {
      handleSubmit();
    }
  };

  if (isLoading) {
    return (
      <main className="blitz-page">
        <div className="blitz-question-container">
          <p className="blitz-question-text">
            Загружаем блиц...
          </p>
        </div>
        <GameStyles />
      </main>
    );
  }

  if (errorMessage && questions.length === 0) {
    return (
      <main className="blitz-page">
        <div className="blitz-question-container">
          <p className="text-red-400 text-sm">
            {errorMessage}
          </p>
          <button
            className="blitz-next-btn"
            onClick={() => window.location.reload()}
          >
            Повторить загрузку
          </button>
        </div>
        <GameStyles />
      </main>
    );
  }

  if (isFinished) {
    return (
      <main className="blitz-page">
        <div className="blitz-question-container blitz-result">
          <div className="blitz-result-header">
            <span className="blitz-result-label">
              {isExpired ? "Время блица истекло" : "Блиц завершён"}
            </span>
          </div>

          <div className="blitz-result-time">
            <span className="blitz-result-time-label">
              {isExpired ? "Отведённое время" : "Время прохождения"}
            </span>
            <span className="blitz-result-time-value">
              {formatTime(finalTime)}
            </span>
          </div>

          <p className="blitz-question-text">
            Ваш результат: {score} из {questions.length} баллов!
          </p>

          {isExpired && (
            <p className="text-red-300 text-sm mt-4">
              Вы не успели завершить блиц за отведённое время.
            </p>
          )}

          <button
            className="blitz-next-btn"
            onClick={() => router.push("/rating")}
          >
            К рейтингу
          </button>
        </div>

        <GameStyles />
      </main>
    );
  }

  const question = questions[currentQuestion];

  if (!question) {
    return (
      <main className="blitz-page">
        <div className="blitz-question-container">
          <p className="blitz-question-text">
            Не удалось определить текущий вопрос.
          </p>
        </div>
        <GameStyles />
      </main>
    );
  }

  const timeIsOver = remainingSeconds <= 0;

  return (
    <main className="blitz-page">
      <div className="blitz-question-container">
        <div className="blitz-result-time mb-6">
          <span className="blitz-result-time-label">
            Осталось времени
          </span>
          <span
            className={`blitz-result-time-value ${
              remainingSeconds <= 30 ? "text-red-400" : ""
            }`}
          >
            {formatTime(remainingSeconds)}
          </span>
        </div>

        <div className="blitz-question-number">
          Вопрос {currentQuestion + 1} из {questions.length}
        </div>

        <div className="blitz-question-text">
          {question.question}
        </div>

        <div className="blitz-options">
          <input
            type="text"
            value={answers[question.id] ?? ""}
            onChange={(e) => handleAnswerChange(e.target.value)}
            placeholder="Введите ваш ответ..."
            disabled={isSubmitting || timeIsOver}
            className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-4 text-white outline-none placeholder:text-white/40 focus:border-blue-400"
          />
        </div>

        {errorMessage && (
          <p className="text-red-400 text-sm mt-4">
            {errorMessage}
          </p>
        )}

        {timeIsOver && (
          <button
            className="blitz-next-btn"
            onClick={expireSession}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Завершаем блиц..."
              : "Завершить блиц"}
          </button>
        )}

        {!timeIsOver && (
          <button
            className="blitz-next-btn"
            onClick={handleNext}
            disabled={
              !answers[question.id]?.trim() || isSubmitting
            }
          >
            {isSubmitting
              ? "Отправляем ответы..."
              : currentQuestion === questions.length - 1
                ? "Завершить блиц"
                : "Следующий вопрос"}
          </button>
        )}
      </div>

      <GameStyles />
    </main>
  );
}
