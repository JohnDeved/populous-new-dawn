#include "../original.h"

// 0049a190
/* Tribe flag 0x200000 of the player */
int player_people_protected(void) { return game_state.tribes[player_tribe].flags & 0x200000; }
