-- Claude (and compatible) fork: resume parent session with --fork-session on first run after DB fork.
ALTER TABLE "Chat" ADD COLUMN "harnessForkParentSessionId" TEXT;
