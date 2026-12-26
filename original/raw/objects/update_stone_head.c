#include "../original.h"

// 004fbd20
/* Choose the picture and animation of the Stone Head that belongs to a trigger */

void update_stone_head(int param_1,T_object *param_2,char param_3,int param_4)

{
  T_object *poVar1;
  T_object *poVar2;
  ushort uVar3;
  byte bVar4;
  ushort uStack_2;

  if (param_2 == (T_object *)0x0) {
    uStack_2 = (ushort)((uint)*(undefined4 *)(param_1 + 0x3d) >> 0x10);
    poVar1 = stone_heads;
    do {
      poVar2 = poVar1;
      param_2 = (T_object *)0x0;
      if (poVar2 == (T_object *)0x0) break;
      poVar1 = poVar2->next_in_list;
    } while (((((poVar2->flags2 & 1) != 0) || (poVar2->state == 0xc)) ||
             ((poVar2->flags2 & 0x20000) == 0)) ||
            ((((poVar2->x ^ (ushort)*(undefined4 *)(param_1 + 0x3d)) & 0xfe00) != 0 ||
             (param_2 = poVar2, ((poVar2->y ^ uStack_2) & 0xfe00) != 0))));
  }
  if (param_2 != (T_object *)0x0) {
    if (*(char *)(param_1 + 0x68) == '\x03') {
      param_2->field_0x97 = 1;
      if (param_4 != 0) {
        param_2->sprite = 8;
        set_scenery_model(param_2,4,8);
      }
      if (param_3 != '\0') {
        run_animation_to(param_2,0x31);
        return;
      }
      if ((param_2->render_flags & 0x400) == 0) {
        hold_animation_at(param_2,1);
        return;
      }
    }
    else if (*(char *)(param_1 + 0x68) == '\x05') {
      param_2->field_0x97 = 5;
      param_2->sprite = 0x9d;
      set_scenery_model(param_2,2,0x9d);
    }
    else if ((*(byte *)(param_1 + 0x6d) & 0x20) == 0) {
      if ((*(byte *)(param_1 + 0x6d) & 0x10) != 0) {
        param_2->field_0x97 = 3;
        if (((*(byte *)(param_1 + 0x6d) & 1) == 0) || ((*(byte *)(param_1 + 0x6d) & 8) == 0)) {
          bVar4 = 2;
          uVar3 = 0x93;
        }
        else {
          bVar4 = 4;
          uVar3 = 0x92;
        }
        param_2->sprite = uVar3;
        set_scenery_model(param_2,bVar4,uVar3);
        return;
      }
      param_2->field_0x97 = 4;
      param_2->sprite = 0x95;
      if (param_4 != 0) {
        set_scenery_model(param_2,4,0x95);
      }
      if ((*(byte *)(param_1 + 0x6d) & 1) == 0) {
        if ((param_2->render_flags & 0x400) == 0) {
          hold_animation_at(param_2,1);
          return;
        }
      }
      else {
        if ((*(byte *)(param_1 + 0x6d) & 8) != 0) {
          release_animation(param_2);
          return;
        }
        if ((param_2->render_flags & 0x400) == 0) {
          hold_animation_at(param_2,7);
          return;
        }
      }
    }
    else {
      param_2->field_0x97 = 2;
      param_2->sprite = 0x2d;
      if (param_4 != 0) {
        set_scenery_model(param_2,4,0x2d);
      }
      if ((*(byte *)(param_1 + 0x6d) & 1) != 0) {
        release_animation(param_2);
        return;
      }
      if ((param_2->render_flags & 0x400) == 0) {
        hold_animation_at(param_2,1);
        return;
      }
    }
  }
  return;
}
