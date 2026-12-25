#include "../original.h"

// 00504920
/* Life of all info panels, once per frame */

void step_info_panels(void)

{
  T_building *building;
  T_object *poVar1;
  char cVar2;
  sbyte sVar3;
  uint uVar4;
  uint uVar5;
  T_object *poVar6;
  int iVar7;
  T_info_panel *piVar8;
  uint local_14;
  int local_10;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  if (info_panel_count != 0) {
    piVar8 = info_panels;
    uVar4 = (uint)info_panel_count;
    local_14 = 0;
    local_10 = 0;
    if (uVar4 != 0) {
      do {
        if (piVar8->used != 0) {
          local_10 = local_10 + 1;
          poVar6 = object_by_id[piVar8->panel_object];
          building = (T_building *)object_by_id[piVar8->object];
          panel_anchor_point(piVar8,poVar6,building,&frame_8.local_8);
          move_object(poVar6,&frame_8.local_8);
          if ((piVar8->automatic != 0) && (piVar8->phase == 1)) {
            cVar2 = is_activity_panel_wanted(building);
            if (cVar2 == '\0') {
              piVar8->frames_left = 0;
              building->flags3 = building->flags3 & 0xff7fffff;
            }
            else {
              building->flags3 = building->flags3 | 0x800000;
              piVar8->frames_left = piVar8->stay_frames;
            }
          }
          if (piVar8->frames_left == 0) {
            sVar3 = piVar8->phase;
            if (((-1 < sVar3) && ((&piVar8->field_0x16)[sVar3 * 4] == '\x01')) &&
               (*(short *)&piVar8->field_0x22 != 0)) {
              free_panel_effect(CONCAT22(sVar3 >> 7,*(short *)&piVar8->field_0x22));
              *(undefined2 *)&piVar8->field_0x22 = 0;
            }
            sVar3 = piVar8->phase + 1;
            piVar8->phase = sVar3;
            if (sVar3 < 3) {
              piVar8->frames_left = (&piVar8->open_frames)[sVar3 * 2];
              sVar3 = piVar8->phase;
              iVar7 = (int)sVar3;
              if ((&piVar8->field_0x16)[iVar7 * 4] == '\x01') {
                cVar2 = start_panel_effect(&piVar8->field_0x22,(&piVar8->field_0x17)[iVar7 * 4],
                                     CONCAT11((char)((ushort)(&piVar8->open_frames)[iVar7 * 2] >> 8)
                                              ,sVar3 == 0),
                                     CONCAT22((short)((uint)poVar6 >> 0x10),piVar8->width),
                                     CONCAT22(sVar3 >> 7,piVar8->height),
                                     (&piVar8->open_frames)[iVar7 * 2]);
                if (cVar2 == '\0') {
                  (&piVar8->field_0x16)[piVar8->phase * 4] = 0;
                }
              }
            }
            else {
              uVar5 = local_14 & 0xff;
              sVar3 = info_panels[uVar5].phase;
              if (((-1 < sVar3) && (sVar3 < 3)) &&
                 ((*(char *)(uVar5 * 0x9e + 0x895fcf + sVar3 * 4) == '\x01' &&
                  (*(short *)&info_panels[uVar5].field_0x22 != 0)))) {
                free_panel_effect(CONCAT22(sVar3 >> 7,*(short *)&info_panels[uVar5].field_0x22));
                *(undefined2 *)&info_panels[uVar5].field_0x22 = 0;
              }
              poVar6 = (T_object *)0x0;
              if (((info_panels[uVar5].object != 0) &&
                  (poVar1 = object_by_id[info_panels[uVar5].object], (poVar1->flags2 & 1) == 0)) &&
                 (poVar1->class != 0)) {
                poVar6 = poVar1;
              }
              if (poVar6 != (T_object *)0x0) {
                poVar6->flags3 = poVar6->flags3 & 0xff7fffff;
              }
              poVar6 = (T_object *)0x0;
              info_panels[uVar5].used = 0;
              info_panels[uVar5].frames_left = 0;
              info_panels[uVar5].object = 0;
              info_panel_count = info_panel_count - 1;
              if (((info_panels[uVar5].panel_object != 0) &&
                  (poVar1 = object_by_id[info_panels[uVar5].panel_object], (poVar1->flags2 & 1) == 0
                  )) && (poVar1->class != 0)) {
                poVar6 = poVar1;
              }
              if (poVar6 != (T_object *)0x0) {
                delete_object(poVar6);
              }
            }
          }
          if ((piVar8->frames_left != 0) &&
             (piVar8->frames_left = piVar8->frames_left + -1,
             (&piVar8->field_0x16)[piVar8->phase * 4] == '\x01')) {
            step_panel_effect(&piVar8->field_0x22);
          }
        }
        piVar8 = piVar8 + 1;
        local_14 = local_14 + 1;
      } while (local_10 < (int)uVar4);
    }
  }
  return;
}
