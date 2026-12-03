import { useState } from "react";
import { getBlockedItems } from "@/lib/moderation";

export function useFavoritesStateController() {
  const [isReady, setIsReady] = useState(false);
  const [memberName, setMemberName] = useState("");
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    displayName: "",
    pronouns: "",
    homeCity: "",
    residentCountry: "",
  });
  const [favorites, setFavorites] = useState([]);
  const [added, setAdded] = useState([]);
  const [places, setPlaces] = useState([]);
  const [events, setEvents] = useState([]);
  const [isAtlasLoading, setIsAtlasLoading] = useState(false);
  const [atlasLoadError, setAtlasLoadError] = useState("");

  const [blockedItems, setBlockedItems] = useState(() => getBlockedItems());
  const [syncWarning, setSyncWarning] = useState("");
  const [memberRank, setMemberRank] = useState(null);
  const [networkMembers, setNetworkMembers] = useState([]);
  const [followingUserIds, setFollowingUserIds] = useState([]);
  const [followingFeedRows, setFollowingFeedRows] = useState([]);
  const [networkLoading, setNetworkLoading] = useState(false);
  const [networkWarning, setNetworkWarning] = useState("");

  const [nowTs, setNowTs] = useState(() => Date.now());

  return {
    isReady,
    setIsReady,
    memberName,
    setMemberName,
    setIsEditingProfile,
    profileForm,
    setProfileForm,
    favorites,
    setFavorites,
    added,
    setAdded,
    places,
    setPlaces,
    events,
    setEvents,
    isAtlasLoading,
    setIsAtlasLoading,
    atlasLoadError,
    setAtlasLoadError,
    blockedItems,
    setBlockedItems,
    syncWarning,
    setSyncWarning,
    memberRank,
    setMemberRank,
    networkMembers,
    setNetworkMembers,
    followingUserIds,
    setFollowingUserIds,
    followingFeedRows,
    setFollowingFeedRows,
    setNetworkLoading,
    setNetworkWarning,
    nowTs,
    setNowTs
  };
}
