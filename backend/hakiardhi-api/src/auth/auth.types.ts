import { Prisma } from "../prisma/generated/browser.js";

export type SignUp = {
    email: string;
    name: string;
    role: Role;
    password: string;
}

export type Signin = {
    email: string;
    password: string
}

export interface SigninResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export type User = {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface CreateUserDto {
  name: string;
  email: string;
  role: Role;
  passwordHash?: string; // Optional if handled/generated in auth or service
}

export interface ListUsersQuery {
  search?: string;
  role?: string;
}

export const USER_SAFE_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type Role = "LandOwner" | "Resgistrar" | "Admin" 