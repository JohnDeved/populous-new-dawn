#include "../original.h"

// 00419a90
/* WARNING: Removing unreachable block (ram,0x00419d41) */
/* WARNING: Removing unreachable block (ram,0x00419c8b) */
/* WARNING: Removing unreachable block (ram,0x00419c95) */
/* WARNING: Removing unreachable block (ram,0x00419d4b) */
/* Move and turn the camera after the portrait person; stop when he is gone or stands still */

void step_follow_camera(void)

{
  bool bVar1;
  bool bVar2;
  bool bVar3;
  T_tribe *ptVar4;
  undefined2 uVar5;
  ushort uVar6;
  short sVar7;
  int iVar8;
  int iVar9;
  int iVar10;
  uint uVar11;
  uint uVar12;
  int iVar13;
  T_object *object;
  struct __attribute__((packed)) { byte local_b; char local_a; char local_9; undefined4 local_8; ushort local_4; ushort local_2; } frame_b;

  iVar8 = (int)player_tribe;
  bVar1 = false;
  frame_b.local_a = '\x01';
  bVar3 = false;
  frame_b.local_b = 0;
  frame_b.local_9 = '\0';
  if (PART(game_state,838940,1) == '\0') {
    return;
  }
  object = (T_object *)0x0;
  bVar2 = false;
  if (game_state.portrait_person != 0) {
    object = object_by_id[game_state.portrait_person];
    if (((object != (T_object *)0x0) && (object->class == 1)) && (0 < *(short *)&object->field_0x6e))
    {
      bVar2 = true;
    }
    if (!bVar2) {
      game_state.portrait_person = 0;
      object = (T_object *)0x0;
    }
  }
  if (object != (T_object *)0x0) {
    if ((((object->field_0x76 & 0x20) == 0) && ((object->flags2 & 0x800) == 0)) &&
       (object->speed == 0)) {
      if (((PART(game_state,838943,1) & 8) == 0) &&
         (PART(game_state,838948,1) = PART(game_state,838948,1) + '\x01', '\b' < (char)PART(game_state,838948,1)
         )) {
        bVar1 = true;
      }
    }
    else {
      PART(game_state,838948,1) = 0;
    }
    if (object->tribe != -1) goto LAB_00419b51;
  }
  bVar1 = true;
LAB_00419b51:
  if (bVar1) {
    if ((PART(game_state,838943,1) & 2) != 0) {
      bVar1 = true;
      if ((((camera_glides != '\0') && (PART(game_state,838926,2) == camera_goal_x)) &&
          (PART(game_state,838928,2) == camera_goal_y)) && (camera_goal_angle == -1)) {
        bVar1 = false;
      }
      if (bVar1) {
        camera_glides = '\0';
        plan_camera_motion(0x969e86,0xffffffff);
      }
      cancel_flyby();
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      camera_spin = 0;
    }
    PART(game_state,838940,1) = 0;
    PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
  }
  else {
    PART(game_state,838926,2) = object->x;
    PART(game_state,838928,2) = object->y;
    if (((object->flags2 & 0x800) != 0) || (vconfig_index_start == '\x04')) {
      bVar3 = true;
    }
    iVar9 = frame_b.local_8;
    if (!bVar3) {
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      frame_b.local_4 = object->x - object->velocity_x;
      frame_b.local_2 = object->y - object->velocity_y;
      if ((((object->flags3 & 0x100) != 0) && (((byte)session_flags & 2) == 0)) &&
         ((iVar9 = frame_counter - object->visit_stamp, iVar9 != 0 && (frames_last_second != 0)))) {
        iVar9 = turns_last_second * iVar9;
        frame_b.local_4 = frame_b.local_4 + (short)((object->velocity_x * iVar9) / (int)frames_last_second);
        frame_b.local_2 = frame_b.local_2 + (short)((object->velocity_y * iVar9) / (int)frames_last_second);
      }
      if (draw_mode == 2) {
        game_state.tribes[iVar8].camera_x = frame_b.local_4;
        game_state.tribes[iVar8].camera_y = frame_b.local_2;
      }
      else {
        PART(frame_b.local_8,0,2) = game_state.tribes[iVar8].camera_x;
        PART(frame_b.local_8,2,2) = game_state.tribes[iVar8].camera_y;
        iVar13 = 0x800;
        iVar9 = calc_distance_toroidal((short *)&frame_b.local_8,(short *)&frame_b.local_4);
        iVar10 = 0x40;
        if ((PART(level_flags_1,2,1) & 0x10) != 0) {
          iVar13 = (int)(DAT_0089c6a9 * 0x800 + (DAT_0089c6a9 * 0x800 >> 0x1f & 0xffU)) >> 8;
          iVar10 = (int)(DAT_0089c6a9 * 0x40 + (DAT_0089c6a9 * 0x40 >> 0x1f & 0xffU)) >> 8;
        }
        if (iVar13 < iVar9) {
          PART(game_state,838943,1) = PART(game_state,838943,1) | 2;
          ptVar4 = game_state.tribes + iVar8;
          PART(frame_b.local_8,0,2) = ptVar4->camera_x;
          PART(frame_b.local_8,2,2) = ptVar4->camera_y;
          uVar12 = (uint)(ushort)(frame_b.local_4 - ptVar4->camera_x);
          uVar11 = (uint)(ushort)(frame_b.local_2 - game_state.tribes[iVar8].camera_y);
          if (0x7fff < uVar12) {
            uVar12 = uVar12 - 0x10000;
          }
          if (0x7fff < uVar11) {
            uVar11 = uVar11 - 0x10000;
          }
          uVar6 = calc_angle(uVar12,-uVar11);
          move_by_angle((T_position *)&game_state.tribes[iVar8].camera_x,uVar6 & 0x7ff,(short)iVar13);
        }
        else if (iVar9 < iVar10) {
          game_state.tribes[iVar8].camera_x = frame_b.local_4;
          game_state.tribes[iVar8].camera_y = frame_b.local_2;
        }
        else {
          uVar12 = (uint)(ushort)(frame_b.local_4 - (short)frame_b.local_8);
          uVar11 = (uint)(ushort)(frame_b.local_2 - PART(frame_b.local_8,2,2));
          if (0x7fff < uVar12) {
            uVar12 = uVar12 - 0x10000;
          }
          if (0x7fff < uVar11) {
            uVar11 = uVar11 - 0x10000;
          }
          uVar6 = calc_angle(uVar12,-uVar11);
          iVar13 = (extra_turns + 1) * 0xc0;
          if (iVar9 < 0) {
            iVar9 = 0;
          }
          if (iVar13 < iVar9) {
            iVar9 = iVar13;
          }
          move_by_angle((T_position *)&game_state.tribes[iVar8].camera_x,uVar6 & 0x7ff,(short)iVar9);
        }
      }
      if (PART(game_state,838942,1) == '\x01') {
        if (PART(game_state,838945,1) == '\0') {
          PART(game_state,838945,1) = 6;
        }
        PART(game_state,838936,2) = PART(game_state,838932,2);
      }
      else if (PART(game_state,838942,1) == '\x02') {
        if (PART(game_state,838945,1) == '\0') {
          PART(game_state,838945,1) = 8;
        }
        PART(game_state,838936,2) = game_state.tribes[iVar8].camera_angle + PART(game_state,838934,2);
      }
      else if (PART(game_state,838942,1) == '\x03') {
        if (PART(game_state,838945,1) == '\0') {
          PART(game_state,838945,1) = 1;
        }
        PART(game_state,838944,1) = PART(game_state,838944,1) + -1;
        if ((char)PART(game_state,838944,1) < '\x01') {
          PART(game_state,838944,1) = 4;
          iVar9 = find_follow_angle((int)(short)game_state.tribes[iVar8].camera_angle,object,
                                    &frame_b.local_b);
          if ((short)PART(game_state,838936,2) != iVar9) {
            PART(game_state,838936,2) = SUB42(iVar9,0);
            if (frame_b.local_b == 0) {
              PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfb;
            }
            else if ((PART(game_state,838943,1) & 4) == 0) {
              PART(game_state,838943,1) = PART(game_state,838943,1) | 4;
              PART(game_state,838945,1) = 2;
            }
          }
        }
      }
      uVar5 = PART(game_state,838936,2);
      PART(game_state,838936,2) = PART(game_state,838936,2) & 0x7ff;
      sVar7 = angle_distance(uVar5 & 0x7ff,game_state.tribes[iVar8].camera_angle);
      iVar9 = (int)sVar7;
      switch(PART(game_state,838945,1)) {
      case 0x1:
        if (0x44 < iVar9) {
          PART(game_state,838945,1) = 4;
        }
        break;
      case 0x2:
      case 0x6:
        PART(game_state,838947,1) = 8;
        PART(game_state,838945,1) = PART(game_state,838945,1) + '\x01';
      case 0x3:
      case 0x7:
        if (iVar9 < 0x45) {
          if (PART(game_state,838945,1) == '\x03') {
            PART(game_state,838945,1) = 1;
          }
          else if (PART(game_state,838945,1) == '\a') {
            PART(game_state,838945,1) = 0;
          }
          else {
            PART(game_state,838945,1) = SUB41(frame_b.local_8,0);
          }
        }
        else {
          frame_b.local_9 = '\x01';
        }
        break;
      case 0x4:
        PART(game_state,838946,1) = 3;
        PART(game_state,838945,1) = PART(game_state,838945,1) + '\x01';
      case 0x5:
        PART(game_state,838946,1) = PART(game_state,838946,1) + -1;
        if ((char)PART(game_state,838946,1) < '\x01') {
          PART(game_state,838945,1) = 2;
        }
        break;
      case 0x8:
        frame_b.local_a = '\0';
        frame_b.local_9 = '\x01';
        PART(game_state,838947,1) = 1;
      }
    }
    if (frame_b.local_9 != '\0') {
      if ((char)PART(game_state,838947,1) < '\x02') {
        PART(game_state,838947,1) = 1;
      }
      else {
        PART(game_state,838947,1) = PART(game_state,838947,1) + -1;
      }
      sVar7 = turn_direction(PART(game_state,838936,2),game_state.tribes[iVar8].camera_angle);
      if (frame_b.local_a != '\0') {
        iVar8 = (int)(0x22 / (longlong)(int)(char)PART(game_state,838947,1));
        if (iVar9 < 0) {
          iVar9 = 0;
        }
        if (iVar8 < iVar9) {
          iVar9 = iVar8;
        }
      }
      PART(game_state,838938,2) = (short)iVar9 * sVar7;
    }
    if (PART(game_state,838938,2) != 0) {
      turn_camera((int)(short)PART(game_state,838938,2),0);
      PART(game_state,838938,2) =
           (short)((short)PART(game_state,838938,2) * 0xb8 +
                   ((short)PART(game_state,838938,2) * 0xb8 >> 0x1f & 0xffU) >> 8);
      return;
    }
  }
  return;
}
