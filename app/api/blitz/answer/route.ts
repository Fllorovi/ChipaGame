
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
    const elapsedSeconds = Number(body.elapsedSeconds);

    if (
      !Array.isArray(answers) ||
      answers.length !== 7 ||
      !answers.every(
        (answer) =>
          typeof answer === "string" && answer.trim().length > 0
      )
    ) {
      return NextResponse.json(
        { error: "Необходимо заполнить все 7 ответов" },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(elapsedSeconds) ||
      elapsedSeconds < 0
    ) {
      return NextResponse.json(
        { error: "Некорректное время прохождения" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc(
      "submit_blitz_answers",
      {
        p_answers: answers.map((answer: string) => answer.trim()),
        p_elapsed_seconds: null,
      }
    );

    if (error) {
      console.error("Blitz DB error:", error);

      if (error.message.includes("BLITZ_ALREADY_SUBMITTED")) {
        return NextResponse.json(
          { error: "Вы уже отправили ответы на блиц" },
          { status: 409 }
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
