/** What only certain eyes are given: the camera's film, the pocket mirror, the binoculars. Layer 2 is the televisions'. */
export const HIDDEN_LAYER = 3;
/** The thing in the player's own hand, which no other camera should draw. */
export const HAND_LAYER = 4;
/** The player's own body. The televisions' cameras are never given it. */
export const BODY_LAYER = 5;
/** Their head: in the way of their own eyes, so only mirrors are given it. */
export const HEAD_LAYER = 6;
/** Who is only in a reflection of a reflection. No other eye is ever given it. */
export const TWICE_LAYER = 7;
/** What there still is where there is nothing: him, and what he holds. Their own body and what lights it, too. */
export const VOID_LAYER = 8;
