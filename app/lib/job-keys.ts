// encoding: utf-8
/**
 * localStorage keys for the job list and the active job. page.tsx reads them;
 * backup restore writes them. Note: not prefixed with tab-contexts' `P` ("ust-hub-v2-").
 */
export const JOB_LIST_KEY = "ust-hub-jobList";
export const ACTIVE_JOB_KEY = "ust-hub-activeJobId";

/** Wrong key a backup "merge" wrote the combined job list to (PR #16); recovered on load. */
export const STRAY_JOB_LIST_KEY = "ust-hub-v2-jobList";
/** Same mistake for the active job; the value is unused, only cleaned up. */
export const STRAY_ACTIVE_JOB_KEY = "ust-hub-v2-activeJobId";
