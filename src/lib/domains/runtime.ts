import { domainProviderFromEnv, type DomainProvider } from "./provider";

/** The hosting provider for this process, from the environment. One place so tests can swap it. */
export function getDomainProvider(): DomainProvider | null {
  return domainProviderFromEnv(process.env);
}
