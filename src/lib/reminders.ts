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

type ReminderMoment = 'morning' | 'midday' | 'afternoon' | 'evening';

const hydrationMessagesByMoment: Record<ReminderMoment, string[]> = {
    morning: [
        'Buenos dias, {nickname}. Un vaso de agua ahora deja el dia mejor encaminado.',
        '{nickname}, empieza suave: agua primero y luego seguimos con todo.',
        'Primer checkpoint del dia: unos traguitos de agua y una mini victoria.',
        'Tu cuerpo acaba de abrir el dia. Dale agua antes del ruido.',
    ],
    midday: [
        'Vas bien, {nickname}. Pausa corta, agua, y sigues con mas energia.',
        'Mitad del dia: un vaso ahora ayuda a que la tarde no pese tanto.',
        'Toma agua y cuenta esto como una decision pequena que suma.',
        '{nickname}, no tiene que ser perfecto. Unos traguitos ya ayudan.',
    ],
    afternoon: [
        'La tarde pide refuerzo: toma agua y vuelve con calma.',
        '{nickname}, este es tu empujoncito amable para hidratarte.',
        'Un vaso ahora evita llegar al final del dia corriendo detras de la meta.',
        'A veces cuesta sostener el habito. Hazlo pequeno: agua ahora.',
    ],
    evening: [
        'Cerrando el dia, {nickname}: agua tranquila y sin excederte.',
        'Ultimo tramo. Un vaso pequeno tambien cuenta.',
        'Gracias por seguir cuidandote hoy. Toma agua y baja el ritmo.',
        'Tu constancia no necesita ruido: un poco de agua y seguimos.',
    ],
};

const hydrationMessages = [
    '{nickname}, toma aguita. Tu cuerpo te lo va a agradecer.',
    '{nickname}, tu agua te esta esperando.',
    'Vamos {nickname}, unos traguitos de agua y seguimos.',
    'Recordatorio noble: hidratate un poquito.',
    '{nickname}, no ignores tu vasito de agua.',
    'Pausa rapida: agua primero, caos despues.',
    'Tu yo del futuro te pide agua en este momento.',
    'No es mucho: solo unos traguitos y seguimos.',
    '{nickname}, este es tu aviso elegante para tomar agua.',
    'Tu cuerpo pidio soporte tecnico: necesita agua.',
    'Agua ahora, rinoncitos felices despues.',
    '{nickname}, no negocies con la sed. Toma agua.',
    'Mini mision: tomar agua. Tiempo estimado: 20 segundos.',
    'Vamos bien, pero falta aguita.',
    'Este mensaje viene con carino y firmeza: toma agua.',
    '{nickname}, tu salud tambien se construye con cosas pequenas.',
    '{nickname}, un vasito mas cerca de cumplir tu meta.',
    'Tu agua no se va a tomar sola.',
    'Alerta suave: toca hidratarse.',
    'Pausa de reina: toma agua y vuelve con mas energia.',
];

const finalDayMessages = [
    'Estoy muy orgulloso de ti. Hoy diste lo mejor que pudiste. Descansa, manana seguimos.',
    'Terminamos el dia. Gracias por intentarlo, avanzar y cuidar de ti.',
    'Ultimo recordatorio del dia: toma tu agua con calma y descansa tranquila.',
    'Hoy hiciste lo que pudiste con el dia que tuviste, y eso tambien cuenta.',
    'Cerramos el dia sin presion. Estoy orgulloso de ti por seguir cuidandote.',
];

const creatineMessages = [
    '{nickname}, si hoy corresponde, marca tu creatina. Facil, rapido, hecho.',
    'Tu rutina de creatina esta esperando una confirmacion pequena.',
    '{nickname}, no hace falta pensarlo mucho: creatina tomada, habito reforzado.',
    'Un check simple para cerrar el pendiente de creatina de hoy.',
    'Constancia antes que perfeccion: registra tu creatina si ya toca.',
];

const pendingWaterMessages = [
    '{nickname}, tienes agua pendiente. Si ya la tomaste, marcala y celebra ese avance.',
    'Ese recordatorio de agua sigue abierto. Puedes completarlo u omitirlo sin culpa.',
    'Pequena revision: confirma el agua pendiente y deja limpio el dia.',
    'A veces se olvida registrar, no pasa nada. Cierra el pendiente cuando puedas.',
];

const pendingCreatineMessages = [
    '{nickname}, la creatina quedo pendiente. Si ya la tomaste, registrala ahora.',
    'Tienes una creatina esperando confirmacion. Un toque y queda listo.',
    'No buscamos perfeccion, buscamos continuidad. Revisa tu creatina pendiente.',
    'Ese pendiente de creatina se puede cerrar en segundos.',
];

function randomItem<T>(items: T[]): T {
    return items[Math.floor(Math.random() * items.length)];
}

function fillTemplate(message: string, nickname?: string | null) {
    const safeNickname = nickname?.trim() || DEFAULT_NICKNAME;

    return message.replaceAll('{nickname}', safeNickname);
}

function getReminderMoment(now?: Date, timezone?: string): ReminderMoment | null {
    if (!now || !timezone) return null;
    const hour = getZonedParts(now, timezone).hour;
    if (hour < 11) return 'morning';
    if (hour < 15) return 'midday';
    if (hour < 18) return 'afternoon';
    return 'evening';
}

function messagePoolForMoment(now?: Date, timezone?: string) {
    const moment = getReminderMoment(now, timezone);
    return moment ? [...hydrationMessagesByMoment[moment], ...hydrationMessages] : hydrationMessages;
}

type ReminderMessageOptions = boolean | {
    isLastReminder?: boolean;
    now?: Date;
    timezone?: string;
};

function normalizeReminderOptions(options?: ReminderMessageOptions) {
    if (typeof options === 'boolean') return { isLastReminder: options };
    return options ?? {};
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
    options?: ReminderMessageOptions,
) {
    const nickname = name || DEFAULT_NICKNAME;
    const { isLastReminder = false, now, timezone } = normalizeReminderOptions(options);

    if (isLastReminder) {
        return {
            title: 'Cerramos el dia',
            body: fillTemplate(randomItem(finalDayMessages), nickname),
        };
    }

    if (remainingMl <= 0) {
        return {
            title: 'Meta de hidratacion cumplida',
            body: `${nickname}, ya completaste la meta de hoy. Manten un consumo normal y evita excederte.`,
        };
    }

    const percentage = goalMl > 0 ? Math.min(100, Math.round((consumedTodayMl / goalMl) * 100)) : 0;
    const title = percentage >= 60 ? 'Buen ritmo de agua' : 'Hora de tomar agua';

    return {
        title,
        body: fillTemplate(randomItem(messagePoolForMoment(now, timezone)), nickname),
    };
}

export function buildCreatineReminderMessage(
    name: string | null | undefined,
    doseText?: string | null,
) {
    const nickname = name || DEFAULT_NICKNAME;
    const doseCopy = doseText ? ` (${doseText})` : '';

    return {
        title: 'Recordatorio de creatina',
        body: `${fillTemplate(randomItem(creatineMessages), nickname)}${doseCopy}`,
    };
}

export function buildPendingNudgeMessage(
    name: string | null | undefined,
    type: 'WATER' | 'CREATINE',
) {
    const nickname = name || DEFAULT_NICKNAME;
    const isWater = type === 'WATER';

    return {
        title: isWater ? 'Agua pendiente' : 'Creatina pendiente',
        body: fillTemplate(randomItem(isWater ? pendingWaterMessages : pendingCreatineMessages), nickname),
    };
}
