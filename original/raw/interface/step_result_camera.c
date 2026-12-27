#include "../original.h"

// 0041b6d0
/* Glide to the decided tribe's start cell, then unlock input; also sounds the sky flashes */

void step_result_camera(void)

{
  bool bVar1;
  undefined2 extraout_var;

  if (DAT_0089bb77 != '\0') {
    switch(DAT_0089bb76) {
    case 0:
      if (DAT_0089bb75 != '\0') {
        DAT_0089bb75 = '\0';
        lock_input(4);
        bVar1 = true;
        if (((camera_glides != '\0') && (DAT_0089bb69 == camera_goal_x)) &&
           ((DAT_0089bb6b == camera_goal_y && (camera_goal_angle == DAT_0089bb71)))) {
          bVar1 = false;
        }
        if (bVar1) {
          camera_glides = '\0';
          plan_camera_motion(&DAT_0089bb69,CONCAT22(extraout_var,DAT_0089bb71));
        }
        cancel_flyby();
        PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
        camera_spin = 0;
        PART(game_state,838940,1) = 0;
      }
      if (camera_glides == '\0') {
        DAT_0089bb76 = 3;
      }
      break;
    case 1:
      if (DAT_0089bb75 == '\0') {
        DAT_0089bb75 = '\x01';
        DAT_0089bb76 = 2;
      }
      else if (turn_played != '\0') {
        DAT_0089bb75 = DAT_0089bb75 + -1;
      }
      break;
    case 2:
      if (DAT_0089bb75 != '\0') {
        bVar1 = true;
        DAT_0089bb75 = '\0';
        if ((((camera_glides != '\0') && (DAT_0089bb6d == camera_goal_x)) &&
            (DAT_0089bb6f == camera_goal_y)) && (DAT_0089bb73 == camera_goal_angle)) {
          bVar1 = false;
        }
        if (bVar1) {
          camera_glides = '\0';
          plan_camera_motion(&DAT_0089bb6d,DAT_0089bb73);
        }
        cancel_flyby();
        PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
        camera_spin = 0;
        PART(game_state,838940,1) = 0;
      }
      if (camera_glides == '\0') {
        DAT_0089bb76 = 3;
      }
      break;
    case 3:
      unlock_input(4);
      DAT_0089bb77 = '\0';
    }
  }
  if ((sky_flash_counter != 0) &&
     (sky_flash_counter = sky_flash_counter - 1, (sky_flash_counter & 0xf) == 0)) {
    play_sound(0,0xa2,1);
  }
  return;
}
