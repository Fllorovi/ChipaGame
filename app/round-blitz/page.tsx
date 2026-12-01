
"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { questions } from "./questions";
import Stopwatch from "./components/Stopwatch";
import GameStyles from "./GameStyles";

function formatTime(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;

  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");

  return h > 0
    ? `${String(h).padStart(2, "0")}:${mm}:${ss}`
    : `${mm}:${ss}`;
}

export default function RoundBlitzPage() {
  const router = useRouter();

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<string[]>(
    Array(questions.length).fill("")
  );

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  const [initialSeconds, setInitialSeconds] = useState(0);
  const [finalTime, setFinalTime] = useState(0);
  const [score, setScore] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  const elapsedRef = useRef(0);

  // Загружаем или восстанавливаем попытку из Supabase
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

        if (data.completed) {
          setScore(data.score);
          setFinalTime(data.elapsed_seconds);
          setIsFinished(true);
          return;
        }

        const seconds = data.elapsed_seconds ?? 0;

        elapsedRef.current = seconds;
        setInitialSeconds(seconds);
        setFinalTime(seconds);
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

  const handleTick = useCallback((seconds: number) => {
    elapsedRef.current = seconds;
    setFinalTime(seconds);
  }, []);

  const handleAnswerChange = (value: string) => {
    setAnswers((prev) =>
      prev.map((answer, index) =>
        index === currentQuestion ? value : answer
      )
    );
  };

  const handleSubmit = async () => {
    if (isSubmitting || isFinished) return;

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/blitz/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          answers,
          elapsedSeconds: elapsedRef.current,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось отправить ответы");
      }

      setScore(data.score);
      setFinalTime(data.elapsed_seconds);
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
    if (!answers[currentQuestion].trim() || isSubmitting) return;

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

  if (isFinished) {
    return (
      <main className="blitz-page">
        <div className="blitz-question-container blitz-result">
          <div className="blitz-result-header">
            <span className="blitz-result-label">
              Блиц завершён
            </span>
          </div>

          <div className="blitz-result-time">
            <span className="blitz-result-time-label">
              Время прохождения
            </span>
            <span className="blitz-result-time-value">
              {formatTime(finalTime)}
            </span>
          </div>

          <p className="blitz-question-text">
            Ваш результат: {score} из {questions.length} баллов!
          </p>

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

  return (
    <main className="blitz-page">
      <Stopwatch
        running={!isSubmitting}
        onTick={handleTick}
        initialSeconds={initialSeconds}
      />

      <div className="blitz-question-container">
        <div className="blitz-question-number">
          Вопрос {currentQuestion + 1} из {questions.length}
        </div>

        <div className="blitz-question-text">
          {question.question}
        </div>

        <div className="blitz-options">
          <input
            type="text"
            value={answers[currentQuestion]}
            onChange={(e) => handleAnswerChange(e.target.value)}
            placeholder="Введите ваш ответ..."
            disabled={isSubmitting}
            className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-4 text-white outline-none placeholder:text-white/40 focus:border-blue-400"
          />
        </div>

        {errorMessage && (
          <p className="text-red-400 text-sm mt-4">
            {errorMessage}
          </p>
        )}

        <button
          className="blitz-next-btn"
          onClick={handleNext}
          disabled={
            !answers[currentQuestion].trim() || isSubmitting
          }
        >
          {isSubmitting
            ? "Отправляем ответы..."
            : currentQuestion === questions.length - 1
              ? "Завершить блиц"
              : "Следующий вопрос"}
        </button>
      </div>

      <GameStyles />
    </main>
  );
}
