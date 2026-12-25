#include "../original.h"

// 00419a20
/* Switch on the camera that follows the portrait person; flag 8 keeps it on while standing */

void start_portrait_follow(byte flags)

{
  PART(game_state,838945,1) = 0;
  PART(game_state,838944,1) = 0;
  PART(game_state,838943,1) = PART(game_state,838943,1) | 1;
  DAT_0089c6e3 = 0;
  PART(game_state,838943,1) = PART(game_state,838943,1) | flags;
  PART(game_state,838940,1) = 1;
  PART(game_state,838948,1) = 0;
  return;
}
