#include "../original.h"

// 00431140
/* Left, right and Shift+right click on a message tab */

char click_message_tab(int param_1,byte param_2,int param_3,int param_4,int param_5)

{
  T_message *pmVar1;
  undefined3 uVar2;
  bool bVar3;
  bool bVar4;
  char cVar5;
  int iVar6;
  uint3 uVar8;
  int iVar7;
  uint extraout_ECX;
  uint uVar9;
  uint unaff_EBX;
  bool bVar11;
  bool bVar12;
  char local_27;
  ushort local_24;
  ushort local_22;
  struct __attribute__((packed)) { short local_20; short local_1e; int local_1c; int local_18; int local_14; int local_10; int local_c; int local_8; int local_4; } frame_20;
  undefined2 uVar10;

  local_27 = '\0';
  iVar6 = window_is_open(2);
  pmVar1 = youngest_message;
  if (((iVar6 == 0) && (message_count != 0)) && (param_3 != 0)) {
    frame_20.local_1c = parameterize_by_screen_width(DAT_00683b78);
    frame_20.local_18 = parameterize_by_screen_width(DAT_00683b7c);
    while ((pmVar1 != (T_message *)0x0 && (local_27 == '\0'))) {
      iVar6 = parameterize_by_screen_height(pmVar1->y);
      frame_20.local_14 = parameterize_by_screen_height(pmVar1->height);
      if (((frame_20.local_1c <= param_4) && ((param_4 < frame_20.local_18 + frame_20.local_1c && (iVar6 <= param_5)))) &&
         (param_5 < frame_20.local_14 + iVar6)) {
        uVar2 = (undefined3)(unaff_EBX >> 8);
        unaff_EBX = unaff_EBX & 0xffffff00;
        local_27 = '\x01';
        play_sound(0,0x6a,1);
        bVar4 = false;
        bVar11 = false;
        bVar3 = false;
        bVar12 = false;
        uVar9 = extraout_ECX;
        if (param_1 == 0xf0) {
          unaff_EBX = 1;
          if ((pmVar1->flags & 0x2000) != 0) {
            bVar12 = true;
          }
        }
        else if (param_1 == 0xf1) {
          if ((param_2 & 1) == 0) {
            uVar9 = pmVar1->flags;
            bVar11 = (uVar9 & 0x200000) != 0;
            bVar12 = (uVar9 & 0x40) != 0;
            if ((uVar9 & 0x1000) != 0) {
              unaff_EBX = CONCAT31(uVar2,1);
            }
          }
          else {
            uVar9 = 0;
            bVar3 = true;
            bVar4 = true;
            if ((pmVar1->flags & 0x4000) != 0) {
              unaff_EBX = CONCAT31(uVar2,1);
            }
          }
        }
        uVar10 = (undefined2)(uVar9 >> 0x10);
        if (bVar11) {
          unaff_EBX = unaff_EBX & 0xffffff00;
          bVar12 = false;
          frame_20.local_20 = ((pmVar1->return_cell & 0xfe) + 1) * 0x100;
          local_24 = pmVar1->return_cell & 0xfefe;
          frame_20.local_1e = ((local_24 >> 8) + 1) * 0x100;
          request_camera_focus(&frame_20.local_20,CONCAT22(uVar10,pmVar1->return_angle),0);
          uVar10 = 0;
          messages[(char)((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d)].flags =
               messages[(char)((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d)].flags | 2;
          if ((pmVar1->flags & 0x800) != 0) {
            bVar3 = true;
          }
        }
        if ((bVar12) && ((pmVar1->flags & 0x20) != 0)) {
          frame_20.local_20 = ((pmVar1->target_cell & 0xfe) + 1) * 0x100;
          local_22 = pmVar1->target_cell & 0xfefe;
          frame_20.local_1e = ((local_22 >> 8) + 1) * 0x100;
          request_camera_focus(&frame_20.local_20,CONCAT22(uVar10,pmVar1->target_angle),0);
          messages[(char)((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d)].flags =
               messages[(char)((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d)].flags | 2;
          uVar9 = pmVar1->flags;
          if ((uVar9 & 0x100) == 0) {
            if ((uVar9 & 0x800) != 0) {
              bVar3 = true;
            }
          }
          else {
            bVar3 = false;
            pmVar1->flags = uVar9 | 0x200000;
          }
        }
        if (((char)unaff_EBX != '\0') && ((pmVar1->flags & 0x10) != 0)) {
          frame_20.local_4 = 0;
          frame_20.local_8 = 0;
          frame_20.local_c = 0;
          frame_20.local_10 = 0;
          uVar9 = pmVar1->flags;
          uVar8 = (uint3)(uVar9 >> 8);
          if ((uVar9 & 0x100000) == 0) {
            if (((uVar9 & 1) == 0) || ((uVar9 & 0x200) != 0)) {
              iVar7 = (uint)uVar8 << 8;
            }
            else {
              iVar7 = CONCAT31(uVar8,2);
            }
          }
          else {
            iVar7 = CONCAT31(uVar8,1);
          }
          show_message_box(iVar7,(int)pmVar1->text);
          frame_20.local_10 = (int)(short)frame_20.local_1c;
          frame_20.local_8 = (short)frame_20.local_18 + frame_20.local_10;
          frame_20.local_c = (int)(short)iVar6;
          frame_20.local_4 = (short)frame_20.local_14 + frame_20.local_c;
          grow_message_box_from(&frame_20.local_10);
          cVar5 = (char)((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d);
          unaff_EBX = CONCAT31((int3)(unaff_EBX >> 8),cVar5);
          set_message_box_tab(unaff_EBX);
          messages[cVar5].flags = messages[cVar5].flags | 2;
        }
        if ((bVar3) && ((pmVar1->flags & 1) != 0)) {
          pmVar1->flags = pmVar1->flags | 8;
          messages[(char)((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d)].flags =
               messages[(char)((int)((int)&pmVar1[-0x250f8].y + 2) / 0x2d)].flags | 2;
          if (bVar4) {
            pmVar1->flags = pmVar1->flags | 0x8000;
          }
        }
      }
      pmVar1 = pmVar1->younger_first_next;
    }
  }
  return local_27;
}
