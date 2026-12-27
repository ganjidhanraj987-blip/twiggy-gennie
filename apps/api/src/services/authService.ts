import {
  CITY_CENTROIDS,
  ERROR_CODES,
  LoginRequestSchema,
  SignupRequestSchema,
  type AuthUserSummary,
  type DatasetCity,
} from "@twiggy/contracts";
import { isUniqueConstraintError, prisma, withTransaction } from "@twiggy/database";
import { AppError } from "@twiggy/shared";
import { hashPassword, signAuthToken, verifyPassword } from "./authSecurity";

export interface AuthSessionBundle {
  user: AuthUserSummary;
  profileComplete: boolean;
  sessionToken: string;
  bearerToken: string;
}

const DEFAULT_CITY: DatasetCity = "Bengaluru";

export async function registerUser(rawInput: unknown): Promise<AuthSessionBundle> {
  const input = SignupRequestSchema.parse(rawInput);
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(
      ERROR_CODES.CONFLICT,
      "An account with this email already exists. Try signing in instead.",
      409,
    );
  }

  const passwordHash = await hashPassword(input.password);
  const centroid = CITY_CENTROIDS[DEFAULT_CITY];

  try {
    const created = await withTransaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          phone: input.phone ?? null,
          passwordHash,
          isEvalUser: false,
          profile: {
            create: {
              diet: "veg",
              allergens: [],
              city: DEFAULT_CITY,
              address: "City Centre",
              lat: centroid.lat,
              lng: centroid.lng,
              defaultBudget: 500,
              onboardingCompleted: false,
            },
          },
          cart: {
            create: {
              version: 1,
            },
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          isEvalUser: true,
          profile: {
            select: { onboardingCompleted: true },
          },
        },
      });
      return user;
    });

    const userSummary: AuthUserSummary = {
      id: created.id,
      name: created.name,
      email: created.email,
      phone: created.phone,
      isEvalUser: created.isEvalUser,
    };

    const sessionToken = signAuthToken({
      userId: created.id,
      email: created.email,
      isEvalUser: false,
      tokenType: "session",
    });

    const bearerToken = signAuthToken({
      userId: created.id,
      email: created.email,
      isEvalUser: false,
      tokenType: "bearer",
    });

    return {
      user: userSummary,
      profileComplete: Boolean(created.profile?.onboardingCompleted),
      sessionToken,
      bearerToken,
    };
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        "An account with this email already exists. Try signing in instead.",
        409,
      );
    }
    throw err;
  }
}

export async function loginUser(rawInput: unknown): Promise<AuthSessionBundle> {
  const input = LoginRequestSchema.parse(rawInput);

  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      passwordHash: true,
      isEvalUser: true,
      profile: {
        select: { onboardingCompleted: true },
      },
    },
  });

  // Always run bcrypt verification (against dummy hash if user missing) to resist timing attacks
  const passwordValid = await verifyPassword(input.password, user?.passwordHash);

  if (!user || !passwordValid || user.isEvalUser) {
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Invalid email or password", 401);
  }

  const userSummary: AuthUserSummary = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    isEvalUser: user.isEvalUser,
  };

  const sessionToken = signAuthToken({
    userId: user.id,
    email: user.email,
    isEvalUser: false,
    tokenType: "session",
  });

  const bearerToken = signAuthToken({
    userId: user.id,
    email: user.email,
    isEvalUser: false,
    tokenType: "bearer",
  });

  return {
    user: userSummary,
    profileComplete: Boolean(user.profile?.onboardingCompleted),
    sessionToken,
    bearerToken,
  };
}

export async function getAuthenticatedUserSummary(userId: string): Promise<{
  user: AuthUserSummary;
  profileComplete: boolean;
}> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isEvalUser: true,
      profile: {
        select: { onboardingCompleted: true },
      },
    },
  });

  if (!user) {
    throw new AppError(ERROR_CODES.UNAUTHORIZED, "Session user no longer exists", 401);
  }

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      isEvalUser: user.isEvalUser,
    },
    profileComplete: Boolean(user.profile?.onboardingCompleted),
  };
}
