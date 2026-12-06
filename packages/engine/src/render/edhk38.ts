/**
 * edh-k-38 (CR 201.3, 607.2d, 707.12; Garth One-Eye): the link the card-name choice "Choose a card name that hasn't been chosen from among ..." keeps its names under, and that
 * "Create a copy of the card with the chosen name" reads (parser/templates/zz-cloud/edh-k-38.json, render/steps-flow.ts and render/steps-zones.ts say the two sentences).
 */
export const NAMED_CARD_LINK = 'namedCardChoice';

/** edh-j-742 (CR 201.3, 607.2d; Magar of the Magic Strings): the link a permanent keeps the name noted for it under ("the card with the noted name"). */
export const NOTED_NAME_LINK = 'notedName';
