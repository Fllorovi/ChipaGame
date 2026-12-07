
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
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

        const { data, error } = await supabase.rpc(
            "start_blitz_session"
        );

        if (error) {
            console.error("Blitz start DB error:", error);

            if (error.message.includes("BLITZ_NOT_ALLOWED")) {
                return NextResponse.json(
                    { error: "Ваша команда не допущена к блицу" },
                    { status: 403 }
                );
            }

            if (
                error.message.includes(
                    "BLITZ_NO_ACTIVE_QUESTIONS"
                )
            ) {
                return NextResponse.json(
                    { error: "В блице пока нет активных вопросов" },
                    { status: 400 }
                );
            }

            return NextResponse.json(
                { error: "Ошибка запуска блица" },
                { status: 500 }
            );
        }

        if (!data || !Array.isArray(data.questions)) {
            console.error("Invalid blitz response:", data);

            return NextResponse.json(
                { error: "Сервер не вернул вопросы блица" },
                { status: 500 }
            );
        }

        return NextResponse.json(data);
    } catch (error) {
        console.error("Blitz start API error:", error);

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 }
        );
    }
}
