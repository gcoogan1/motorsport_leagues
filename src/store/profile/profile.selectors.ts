import type { RootState } from "@/store";
import type { ProfileTable, ProfileViewType } from "@/types/profile.types";
import { createSelector } from "@reduxjs/toolkit";

// All user profiles
export const selectAllProfiles = (state: RootState) => state.profile.data;

export const selectFirstCreatedProfile = createSelector(
  selectAllProfiles,
  (profiles) =>
    profiles?.reduce<ProfileTable | null>((first, profile) => {
      if (!first) return profile;
      if (!profile.created_at) return first;
      if (!first.created_at) return profile;
      return Date.parse(profile.created_at) < Date.parse(first.created_at)
        ? profile
        : first;
    }, null) ?? null,
);

export const selectProfileById = (profileId: string) => (state: RootState) =>
  state.profile.data?.find((p) => p.id === profileId);

export const selectCurrentProfile = (state: RootState) =>
  state.profile.currentProfile;

export const selectHasProfiles = createSelector(
  (state: RootState) => state.profile.data,
  (state: RootState) => state.profile.status,
  (profiles, status) => {
    if (status === "loading") return null;
    return profiles != null && profiles.length > 0;
  }
);


export const selectProfileViewType = () =>
  (state: RootState): ProfileViewType => {
    const account = state.account.data;
    const currentProfile = state.profile.currentProfile;

    // Guest (not logged in)
    if (!account) return "guest";

    // Logged in, profile not loaded yet
    if (!currentProfile) return "member";

    // Owner
    if (currentProfile.account_id === account.id) {
      return "owner";
    }

    // Logged in, viewing someone else's profile
    return "member";
  };
