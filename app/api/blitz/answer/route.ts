
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Необходимо авторизоваться" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const answers = body.answers;

    if (
      !Array.isArray(answers) ||
      answers.length === 0 ||
      !answers.every(
        (item: unknown) =>
          typeof item === "object" &&
          item !== null &&
          Number.isInteger(
            (item as { question_id?: unknown }).question_id
          ) &&
          (item as { question_id: number }).question_id > 0 &&
          typeof (item as { answer?: unknown }).answer === "string" &&
          (item as { answer: string }).answer.trim().length > 0
      )
    ) {
      return NextResponse.json(
        { error: "Необходимо заполнить все ответы" },
        { status: 400 }
      );
    }

    const normalizedAnswers = answers.map(
      (item: { question_id: number; answer: string }) => ({
        question_id: item.question_id,
        answer: item.answer.trim(),
      })
    );

    const { data, error } = await supabase.rpc(
      "submit_blitz_answers",
      {
        p_answers: normalizedAnswers,
        p_elapsed_seconds: null,
      }
    );

    if (error) {
      console.error("Blitz DB error:", error);

      if (error.message.includes("BLITZ_NOT_ALLOWED")) {
        return NextResponse.json(
          { error: "Ваша команда не допущена к блицу" },
          { status: 403 }
        );
      }

      if (error.message.includes("BLITZ_ALREADY_SUBMITTED")) {
        return NextResponse.json(
          { error: "Вы уже отправили ответы на блиц" },
          { status: 409 }
        );
      }

      if (error.message.includes("BLITZ_SESSION_NOT_FOUND")) {
        return NextResponse.json(
          {
            error:
              "Сессия блица не найдена. Перезагрузите страницу.",
          },
          { status: 409 }
        );
      }

      if (error.message.includes("BLITZ_NO_ACTIVE_QUESTIONS")) {
        return NextResponse.json(
          { error: "В блице пока нет активных вопросов" },
          { status: 400 }
        );
      }

      if (
        error.message.includes("Количество ответов") ||
        error.message.includes("Передан неизвестный вопрос") ||
        error.message.includes("Вопросы не должны повторяться") ||
        error.message.includes("Все ответы должны быть заполнены")
      ) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { error: "Ошибка сохранения результатов" },
        { status: 500 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Blitz API error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
