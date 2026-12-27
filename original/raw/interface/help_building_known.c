#include "help.h"

// 00425110
/* Whether a link to a building may open */
int help_building_known(byte model) { return game_state.profiles[player_tribe].buildings & 1 << (model & 31); }
