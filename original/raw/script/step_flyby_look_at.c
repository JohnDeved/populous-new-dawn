#include "../original.h"

// 00449d80
/* Advance a look-at track */

bool step_flyby_look_at(void)

{
  ushort *camera_angle;
  short half;
  ushort angle;
  short turn;
  short direction;
  uint dx;
  uint dy;
  int frame;
  ushort cell;
  long double speed;

  half = (short)PART(game_state,838524,2) / 2;
  if ((short)PART(game_state,838522,2) < half) {
    frame = (int)(short)PART(game_state,838522,2);
    if (((PART(game_state,838670,4) & 0x7fffffff) != 0) || ((PART(game_state,838658,4) & 0x7fffffff) != 0))
    {
      if (PARTF(game_state,838670) <= (float)frame) {
        if (PARTF(game_state,838674) > (float)frame) {
          PART(game_state,838662,4) = PART(game_state,838658,4);
        }
        else {
          PARTF(game_state,838662) = (long double)(half - frame) * PARTF(game_state,838654);
        }
      }
      else {
        PARTF(game_state,838662) =
             (long double)PARTF(game_state,838650) * (float)frame + PARTF(game_state,838666);
      }
      PARTF(game_state,838662) = (long double)PARTF(game_state,838662) + _DAT_0058f2f0;
    }
    camera_angle = &game_state.tribes[player_tribe].camera_angle;
    *camera_angle = (longlong)((long double)(int)(short)*camera_angle + PARTF(game_state,838662));
  }
  else {
    if (PART(game_state,838522,2) == (ushort)half) {
      PART(game_state,838658,4) = PART(game_state,838662,4) & 0x7fffffff;
      PART(game_state,838650,4) = PART(game_state,838650,4) & 0x7fffffff;
    }
    cell = PART(game_state,838646,2) & 0xfefe;
    dx = (uint)(ushort)(((byte)cell + 1) * 0x100 - game_state.tribes[player_tribe].camera_x);
    dy = (uint)(ushort)(((cell >> 8) + 1) * 0x100 - game_state.tribes[player_tribe].camera_y);
    if (0x7fff < dx) {
      dx = dx - 0x10000;
    }
    if (0x7fff < dy) {
      dy = dy - 0x10000;
    }
    angle = calc_angle(dx,-dy);
    turn = angle_distance(angle & 0x7ff,game_state.tribes[player_tribe].camera_angle);
    direction = turn_direction(angle & 0x7ff,game_state.tribes[player_tribe].camera_angle);
    speed = (long double)PARTF(game_state,838658) + PARTF(game_state,838650);
    PARTF(game_state,838658) = speed;
    if (_DAT_0058f2f8 < speed) {
      PARTF(game_state,838658) = 256.0f;
    }
    if (PARTF(game_state,838658) < (float)(int)turn) {
      turn = (longlong)(long double)PARTF(game_state,838658);
    }
    camera_angle = &game_state.tribes[player_tribe].camera_angle;
    *camera_angle = *camera_angle + turn * direction;
  }
  render_state_flags = render_state_flags | 0x80;
  camera_angle = &game_state.tribes[player_tribe].camera_angle;
  *camera_angle = *camera_angle & 0x7ff;
  return (short)PART(game_state,838524,2) <= (short)PART(game_state,838522,2);
}
