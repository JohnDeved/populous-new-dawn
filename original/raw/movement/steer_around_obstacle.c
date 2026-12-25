#include "../original.h"

// 004e9720
/* Try eleven headings at single and double speed and steer along a free one */

undefined4 steer_around_obstacle(T_object *object,T_position *position)

{
  byte bVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  bool bVar4;
  bool bVar5;
  ushort uVar6;
  char cVar7;
  short sVar8;
  uint uVar9;
  undefined3 uVar12;
  uint uVar10;
  int iVar11;
  int iVar13;
  undefined2 local_2c;
  short local_2a;
  short local_28;
  T_position local_24;
  int local_1c;
  int local_18;
  uint local_14;
  int local_10;
  uint local_c;
  int local_8;
  int local_4;

  local_1c = 0;
  uVar10 = object->flags2;
  uVar9 = uVar10 | 0x800;
  object->flags2 = uVar9;
  if ((char)object->recovery_counter < 'A') {
    bVar1 = object->motion_mode;
    uVar12 = (undefined3)(uVar9 >> 8);
    uVar10 = CONCAT31(uVar12,bVar1);
    if ((char)bVar1 < '0') {
      uVar10 = CONCAT31(uVar12,bVar1 + 1);
      object->motion_mode = bVar1 + 1;
    }
  }
  else {
    object->motion_mode = 0;
    uVar10 = uVar10 | 0x80000800;
    object->flags2 = uVar10;
  }
  if ((object->flags2 & 0x800) != 0) {
    uVar6 = object->y;
    position->x = object->x;
    position->y = uVar6;
    position->height = object->height;
    local_2c = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    uVar10 = (local_2c & 0xfe) * 2 | local_2c & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar10 * 4 + 1) & 2) == 0) {
      local_8 = 0;
      uVar10 = (uint)object->speed;
      local_c = uVar10;
      do {
        if (local_1c != 0) break;
        local_10 = 0xaa;
        local_4 = (int)(short)object->heading;
        bVar4 = false;
        local_18 = 0;
        iVar13 = (-(uint)((object->motion_mode & 1) == 0) & 0xfffffffe) + 1;
        do {
          if (local_1c != 0) break;
          local_24.height = position->height;
          uVar2 = position->x;
          uVar3 = position->y;
          local_2c = 0;
          local_14 = local_10 * iVar13 + local_4 & 0x7ff;
          local_28 = 0;
          local_24.x = uVar2;
          local_24.y = uVar3;
          ground_velocity(&local_2c,&local_24,local_c,local_14);
          local_24.x = local_24.x + local_2c;
          local_24.height = local_24.height + local_2a;
          local_24.y = local_24.y + local_28;
          iVar11 = calc_point_height(local_24.x,local_24.y);
          local_24.height = (short)iVar11;
          cVar7 = person_step_collision((T_person *)object,&local_24);
          if (cVar7 == '\0') {
            local_1c = 1;
            if (object->motion_timer < 1) {
              sVar8 = ((char)object->motion_mode + 1) * ((short)(local_18 >> 1) + 1);
              object->motion_timer = sVar8;
              object->motion_timer = sVar8 >> 1;
            }
            object->heading = (ushort)local_14;
            position->x = local_24.x;
            position->y = local_24.y;
            position->height = local_24.height;
          }
          bVar5 = !bVar4;
          bVar4 = (bool)(bVar4 + 1U & 1);
          local_10 = local_10 + (bVar5 - 1 & 0xaa);
          local_18 = local_18 + 1;
          iVar13 = -iVar13;
        } while (local_18 < 0xb);
        uVar10 = (uint)object->speed;
        local_c = local_c + uVar10;
        local_8 = local_8 + 1;
      } while (local_8 < 2);
    }
    else {
      object->flags2 = object->flags2 | 0x20000000;
      object->motion_timer = 0;
      local_1c = 1;
    }
  }
  return CONCAT31((int3)(uVar10 >> 8),(undefined1)local_1c);
}
