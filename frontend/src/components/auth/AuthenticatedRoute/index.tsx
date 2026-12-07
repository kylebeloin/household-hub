import type { PropsWithChildren } from "react";
import { matchPath, Navigate, useLocation } from "react-router";
import { HouseholdProvider } from "../../../contexts/household";
import { SignedInUserContext, useUser } from "../../../contexts/user";
import { PageFallback } from "../../loading";
import { AuthBoundary } from "../AuthBoundary";

function AuthenticatedContent({ children }: PropsWithChildren) {
  const user = useUser();
  const location = useLocation();

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return (
    <SignedInUserContext value={user}>
      <HouseholdProvider key={user.id}>{children}</HouseholdProvider>
    </SignedInUserContext>
  );
}

export function RequireUser({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  if (matchPath({ path: "/login", end: true }, pathname)) return children;
  return (
    <AuthBoundary fallback={<PageFallback />}>
      <AuthenticatedContent>{children}</AuthenticatedContent>
    </AuthBoundary>
  );
}
