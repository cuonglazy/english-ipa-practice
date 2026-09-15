export class PortalOrganizationScope {
  private organizationId: string | null = null;
  private revision = 0;

  switchTo(organizationId: string | null) {
    if (organizationId !== this.organizationId) {
      this.organizationId = organizationId;
      this.revision += 1;
    }
    return this.snapshot();
  }

  snapshot() {
    return { organizationId: this.organizationId, revision: this.revision } as const;
  }

  isCurrent(snapshot: { organizationId: string | null; revision: number }) {
    return snapshot.organizationId === this.organizationId && snapshot.revision === this.revision;
  }
}
