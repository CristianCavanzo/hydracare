import type { HydrationLog, HydrationProfile } from '@prisma/client';
import { getZonedParts, isNowInsideWindow, timeToMinutes } from './time';

export function shouldSendReminder(
    profile: HydrationProfile,
    todayLogs: HydrationLog[],
    now: Date,
) {
    const INTERVAL_GRACE_MINUTES = 2;

    if (!profile.remindersEnabled) {
        return { allowed: false, reason: 'REMINDERS_DISABLED' as const };
    }

    if (
        !isNowInsideWindow(
            now,
            profile.timezone,
            profile.reminderStartTime,
            profile.reminderEndTime,
        )
    ) {
        return { allowed: false, reason: 'OUTSIDE_WINDOW' as const };
    }

    const consumedTodayMl = todayLogs.reduce(
        (sum, log) => sum + log.amountMl,
        0,
    );
    const remainingMl = Math.max(
        profile.activeDailyGoalMl - consumedTodayMl,
        0,
    );

    if (remainingMl <= 0 && !profile.allowRemindersAfterGoal) {
        return { allowed: false, reason: 'GOAL_REACHED' as const };
    }

    if (profile.lastReminderSentAt) {
        const minutesSinceLast =
            (now.getTime() - profile.lastReminderSentAt.getTime()) / 1000 / 60;

        const minutesUntilNext =
            profile.reminderIntervalMinutes - minutesSinceLast;

        if (minutesUntilNext > INTERVAL_GRACE_MINUTES) {
            return {
                allowed: false,
                reason: 'INTERVAL_NOT_REACHED' as const,
            };
        }
    }

    return {
        allowed: true,
        reason: 'ALLOWED' as const,
        consumedTodayMl,
        remainingMl,
    };
}

const DEFAULT_NICKNAME = 'piojosa';

const riskAnalystHydrationMessages = [
    '{nickname}, riesgo detectado: baja hidratación. Mitigación inmediata: tomar agua.',
    'Alerta de riesgo operativo: tu vasito sigue pendiente.',
    '{nickname}, análisis rápido: si tomas agua ahora, reduces el riesgo de andar modo pasa.',
    'Riesgo alto de deshidratación. Acción correctiva: unos traguitos de agua.',
    'Control preventivo activado: toma agua antes de que el cuerpo escale el caso.',
    '{nickname}, hallazgo crítico: no has hidratado suficiente. Plan de acción: agua.',
    'Matriz de riesgo actualizada: probabilidad alta de sed, impacto evitable.',
    'Caso en monitoreo: tu hidratación. Recomendación: tomar agua ya.',
    'Debida diligencia corporal: toma agua, {nickname}.',
    'Riesgo residual aceptable solo después de tomar agua.',
    'Tu cuerpo abrió un ticket de riesgo: necesita agua.',
    'Plan de mitigación aprobado: vasito de agua ahora.',
    '{nickname}, no dejemos que este riesgo se materialice. Toma agua.',
    'Análisis concluido: tomar agua es la mejor decisión del día.',
    'Reporte de control interno: falta agüita.',
    'Indicador en amarillo: hidratación bajando. Acción: tomar agua.',
    'Riesgo reputacional para tus riñoncitos si ignoras este mensaje.',
    'Evaluación de riesgo: sed silenciosa. Tratamiento: agua inmediata.',
    'Comité de riesgos decidió que debes tomar agua.',
    '{nickname}, este control no se posterga: toma agua.',
];

const hydrationMessages = [
    '{nickname}, toma agüita. Tu cuerpo te lo va a agradecer.',
    'Ojos de moquitos, ¿ya tomaste agua?',
    '{nickname}, tu agua te está esperando.',
    'Vamos {nickname}, unos traguitos de agua y seguimos.',
    'Recordatorio noble: hidrátate un poquito.',
    '{nickname}, no ignores tu vasito de agua.',
    'Pausa rápida: agua primero, caos después.',
    'Tu yo del futuro te pide agua en este momento.',
    'No es mucho: solo unos traguitos y seguimos.',
    '{nickname}, modo plantita activado: toca agua.',
    'Ojitos bonitos, hidrátate un poquito.',
    '{nickname}, este es tu aviso elegante para tomar agua.',
    'Tu cuerpo pidió soporte técnico: necesita agua.',
    'Agua ahora, riñoncitos felices después.',
    '{nickname}, no negocies con la sed. Toma agua.',
    'Mini misión: tomar agua. Tiempo estimado: 20 segundos.',
    'Vamos bien, pero falta agüita.',
    'Este mensaje viene con cariño y obligación: toma agua.',
    '{nickname}, tu salud también se construye con cosas pequeñas.',
    'Toma agua antes de que tu cuerpo te mande queja formal.',
    '{nickname}, un vasito más cerca de cumplir tu meta.',
    'Tu agua no se va a tomar sola.',
    'Alerta suave: toca hidratarse.',
    'Pausa de reina: toma agua y vuelve con más energía.',
    ...riskAnalystHydrationMessages,
];

const finalDayMessages = [
    'Estoy muy orgulloso de ti. Hoy diste lo mejor que pudiste, y espero que hayas logrado todo lo que te propusiste. Descansa, mañana seguimos.',
    'Terminamos el día. Estoy orgulloso de ti por intentarlo, por avanzar y por cuidar de ti. Ojalá hayas cumplido tus metas de hoy.',
    'Último recordatorio del día: gracias por cuidarte. Estoy muy orgulloso de ti. Descansa tranquila, mañana será otro día para seguir mejorando.',
    'Hoy hiciste lo que pudiste con el día que tuviste, y eso también cuenta. Estoy orgulloso de ti. Toma tu última agüita y descansa.',
    'Cerramos el día con calma. Espero que hayas logrado lo que te propusiste. Estoy muy orgulloso de ti por seguir cuidándote.',
];

function randomItem<T>(items: T[]): T {
    return items[Math.floor(Math.random() * items.length)];
}

function fillTemplate(message: string, nickname?: string | null) {
    const safeNickname = nickname?.trim() || DEFAULT_NICKNAME;

    return message.replaceAll('{nickname}', safeNickname);
}

export function isLastReminderOfDay(
    now: Date,
    timezone: string,
    reminderEndTime: string,
    reminderIntervalMinutes: number,
) {
    const currentMinute = getZonedParts(now, timezone).minuteOfDay;
    const endMinute = timeToMinutes(reminderEndTime);

    return currentMinute + reminderIntervalMinutes > endMinute;
}

export function buildReminderMessage(
    name: string | null | undefined,
    remainingMl: number,
    consumedTodayMl: number,
    goalMl: number,
    isLastReminder = false,
) {
    const nickname = name || DEFAULT_NICKNAME;

    if (isLastReminder) {
        return {
            title: 'Cerramos el día',
            body: fillTemplate(randomItem(finalDayMessages), nickname),
        };
    }

    if (remainingMl <= 0) {
        return {
            title: 'Meta de hidratación cumplida',
            body: `${nickname}, ya completaste la meta de hoy. Mantén un consumo normal y evita excederte.`,
        };
    }

    return {
        title: 'Hora de tomar agua',
        body: fillTemplate(randomItem(hydrationMessages), nickname),
    };
}
