import { use, type PropsWithChildren } from "react";
import { matchPath, Navigate, useLocation } from "react-router";
import { AuthBoundary } from "../AuthBoundary";
import { useUser } from "../UserProvider";

function AuthenticatedContent({ children }: PropsWithChildren) {
  const { userPromise } = useUser();
  const user = use(userPromise);
  const location = useLocation();

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return children;
}

export function RequireUser({ children }: PropsWithChildren) {
  const { pathname } = useLocation();
  if (matchPath({ path: "/login", end: true }, pathname)) return children;
  return (
    <AuthBoundary>
      <AuthenticatedContent>{children}</AuthenticatedContent>
    </AuthBoundary>
  );
}
