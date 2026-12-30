#include "../original.h"

// 0040ce30
/* Work out the segment starts and lengths of all morphs */

void prepare_morphs(void)

{
  ushort uVar1;
  T_object *poVar2;
  short sVar3;
  T_model *poVar4;
  int iVar5;
  T_morph *pmVar6;
  undefined4 *puVar7;
  int iVar8;
  short *psVar9;

  poVar4 = models;
  if (models < obj_mem_end) {
    do {
      poVar4->flags = poVar4->flags & 0xff7f;
      poVar4 = poVar4 + 1;
    } while (poVar4 < obj_mem_end);
  }
  iVar5 = 0;
  pmVar6 = morphs;
  do {
    poVar2 = objects_active;
    if ((uint *)pmVar6->model != (uint *)0xffffffff) {
      if (pmVar6->part_count == 0) {
        pmVar6->model = 0xffffffff;
        for (; poVar2 != (T_object *)0x0; poVar2 = poVar2->next) {
          uVar1 = poVar2->render_flags;
          if (((((uVar1 & 2) == 0) && (draw_types[poVar2->draw_type].kind == 3)) &&
              ((uVar1 & 8) != 0)) && (poVar2->morph == iVar5)) {
            poVar2->render_flags = uVar1 & 0xfff7;
            poVar2->render_flags = uVar1 & 0xfff7 | 2;
          }
        }
      }
      else {
        iVar8 = 0;
        if (0 < pmVar6->part_count) {
          psVar9 = (short *)&pmVar6->parts[0].first;
          puVar7 = (undefined4 *)pmVar6->lengths;
          do {
            psVar9[-3] = (short)puVar7[-0x14];
            if (pmVar6->part_count - iVar8 == 1) {
              sVar3 = (short)pmVar6->keys[0];
            }
            else {
              sVar3 = (short)puVar7[-0x13];
            }
            psVar9[-2] = sVar3;
            psVar9[-1] = (short)*puVar7 + 1;
            if (iVar8 == 0) {
              *psVar9 = 0;
              psVar9[1] = (short)pmVar6->lengths[0];
            }
            else {
              *psVar9 = psVar9[-4] + 1;
              psVar9[1] = (short)*puVar7 + psVar9[-4] + 1;
            }
            psVar9 = psVar9 + 5;
            puVar7 = puVar7 + 1;
            iVar8 = iVar8 + 1;
          } while (iVar8 < pmVar6->part_count);
        }
        models[(int)pmVar6->model].morph_index = (byte)iVar5;
        *(byte *)&models[(int)pmVar6->model].flags =
             (byte)models[(int)pmVar6->model].flags | 0x80;
      }
    }
    pmVar6 = pmVar6 + 1;
    iVar5 = iVar5 + 1;
  } while (pmVar6 < &pal0_mem);
  return;
}
