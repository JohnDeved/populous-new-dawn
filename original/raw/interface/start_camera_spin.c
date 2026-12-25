#include "../original.h"

// 00417c00
void start_camera_spin(short param_1)

{
  DAT_0089c6e3 = param_1;
  if (param_1 != 0) {
    PART(game_state,838932,2) = 0;
    PART(game_state,838942,1) = 0;
    PART(game_state,838934,2) = 0;
    PART(game_state,838945,1) = 0;
    PART(game_state,838944,1) = 0;
  }
  return;
}
