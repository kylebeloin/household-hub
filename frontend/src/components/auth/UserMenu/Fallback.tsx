import { LoadingRegion, Skeleton } from "../../loading";

export function UserMenuFallback() {
  return (
    <LoadingRegion label="Checking your session">
      <Skeleton shape="circle" width="2.5rem" />
    </LoadingRegion>
  );
}
