
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
    try {
        const supabase = await createClient();

        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json(
                { show: false, teamName: null },
                {
                    status: 200,
                    headers: { "Cache-Control": "no-store" },
                }
            );
        }

        const { data: team, error: teamError } = await supabase
            .from("teams")
            .select(
                "id, name, access_status, is_disqualified, blitz_approved"
            )
            .eq("id", user.id)
            .maybeSingle();

        if (teamError) {
            console.error("Blitz invitation team error:", teamError);
            return NextResponse.json(
                { error: "Не удалось проверить допуск к блицу" },
                { status: 500 }
            );
        }

        if (!team) {
            return NextResponse.json({
                show: false,
                teamName: null,
            });
        }

        const { data: gameState, error: stateError } = await supabase
            .from("game_state")
            .select("round2_selection_completed")
            .eq("id", 1)
            .single();

        if (stateError || !gameState) {
            console.error("Blitz invitation state error:", stateError);
            return NextResponse.json(
                { error: "Не удалось проверить состояние игры" },
                { status: 500 }
            );
        }

        const { data: blitzResult, error: blitzError } = await supabase
            .from("blitz_results")
            .select("completed_at")
            .eq("team_id", user.id)
            .maybeSingle();

        if (blitzError) {
            console.error("Blitz invitation result error:", blitzError);
            return NextResponse.json(
                { error: "Не удалось проверить результат блица" },
                { status: 500 }
            );
        }

        const show =
            gameState.round2_selection_completed === true &&
            team.access_status === "approved" &&
            team.is_disqualified === false &&
            team.blitz_approved === true &&
            !blitzResult?.completed_at;

        return NextResponse.json(
            {
                show,
                teamName: team.name,
            },
            {
                headers: { "Cache-Control": "no-store" },
            }
        );
    } catch (error) {
        console.error("Blitz invitation API error:", error);

        return NextResponse.json(
            { error: "Внутренняя ошибка сервера" },
            { status: 500 }
        );
    }
}
