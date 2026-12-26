#include "../original.h"

// 004445d0
/* Whether a map point is inside a turned box, borders included, also across the map edge */

byte point_in_selection_box(T_position *param_1,T_line_wide_related *param_2)

{
  int iVar1;
  bool bVar2;
  bool bVar3;
  byte bVar4;
  uint uVar5;
  uint uVar6;
  int iVar7;
  int iVar8;
  int iVar9;
  int iVar10;
  int iVar11;
  char cVar12;
  bool bVar13;
  char local_37;
  int local_20;
  int local_c;

  bVar4 = 0;
  uVar5 = (uint)param_1->x;
  uVar6 = (uint)param_1->y;
  if ((*(uint *)&param_2->field_0x4 == *(uint *)&param_2[1].field_0x2) &&
     (*(uint *)(param_2 + 2) == *(uint *)&param_2[1].field_0x2)) {
    if ((*(uint *)&param_2[1].field_0x6 == *(uint *)&param_2->field_0x8) &&
       (*(uint *)&param_2[2].field_0x4 == *(uint *)&param_2[1].field_0x6)) {
      if ((uVar5 == *(uint *)&param_2->field_0x4) && (uVar6 == *(uint *)&param_2->field_0x8)) {
LAB_0044461e:
        bVar4 = 1;
      }
      return bVar4;
    }
  }
  if ((*(short *)param_2 == 0) && (*(short *)&param_2[1].field_0xa == 0)) {
    bVar2 = false;
  }
  else {
    bVar2 = true;
  }
  if ((*(short *)&param_2->field_0x2 == 0) && (*(short *)&param_2[1].field_0xc == 0)) {
    bVar3 = false;
  }
  else {
    bVar3 = true;
  }
  local_c = 0;
  do {
    if (local_c == 0) {
      iVar7 = 2;
      local_20 = 1;
      local_37 = param_2->field_0xc;
      cVar12 = *(char *)(param_2 + 1);
    }
    else {
      iVar7 = 3;
      local_20 = 2;
      local_37 = param_2[2].field_0x8;
      cVar12 = param_2[2].field_0xa;
    }
    iVar8 = *(int *)(&param_2->field_0x4 + iVar7 * 0xc) - *(int *)&param_2->field_0x4;
    iVar9 = uVar6 - *(int *)(&param_2->field_0x8 + iVar7 * 0xc);
    iVar10 = *(int *)&param_2->field_0x8 - *(int *)(&param_2->field_0x8 + iVar7 * 0xc);
    iVar11 = uVar5 - *(int *)(&param_2->field_0x4 + iVar7 * 0xc);
    if (iVar8 * iVar9 + iVar10 * iVar11 < 0) {
      bVar13 = false;
    }
    else {
      iVar1 = *(int *)(&param_2->field_0x8 + local_20 * 0xc);
      bVar13 = false;
      if (-1 < (int)((uVar6 - iVar1) *
                     (*(int *)(&param_2->field_0x4 + local_20 * 0xc) -
                     *(int *)(&param_2->field_0x4 + iVar7 * 0xc)) +
                    (uVar5 - *(int *)(&param_2->field_0x4 + local_20 * 0xc)) *
                    (*(int *)(&param_2->field_0x8 + iVar7 * 0xc) - iVar1))) {
        bVar13 = -1 < (int)((uVar6 - *(int *)&param_2->field_0x8) *
                            (*(int *)&param_2->field_0x4 -
                            *(int *)(&param_2->field_0x4 + local_20 * 0xc)) +
                           (uVar5 - *(int *)&param_2->field_0x4) *
                           (iVar1 - *(int *)&param_2->field_0x8));
      }
    }
    if (bVar13) goto LAB_0044461e;
    if (bVar2) {
LAB_004447b6:
      if ((iVar11 + 0x10000) * iVar10 + iVar8 * iVar9 < 0) {
        bVar13 = false;
      }
      else {
        iVar1 = *(int *)(&param_2->field_0x8 + local_20 * 0xc);
        bVar13 = false;
        if (-1 < (int)(((uVar5 - *(int *)(&param_2->field_0x4 + local_20 * 0xc)) + 0x10000) *
                       (*(int *)(&param_2->field_0x8 + iVar7 * 0xc) - iVar1) +
                      (uVar6 - iVar1) *
                      (*(int *)(&param_2->field_0x4 + local_20 * 0xc) -
                      *(int *)(&param_2->field_0x4 + iVar7 * 0xc)))) {
          bVar13 = -1 < (int)(((uVar5 - *(int *)&param_2->field_0x4) + 0x10000) *
                              (iVar1 - *(int *)&param_2->field_0x8) +
                             (uVar6 - *(int *)&param_2->field_0x8) *
                             (*(int *)&param_2->field_0x4 -
                             *(int *)(&param_2->field_0x4 + local_20 * 0xc)));
        }
      }
      if (bVar13) goto LAB_0044461e;
LAB_0044484d:
      if ((bVar3) || (cVar12 != '\0')) {
        if ((iVar9 + 0x10000) * iVar8 + iVar10 * iVar11 < 0) {
          bVar13 = false;
        }
        else {
          iVar1 = *(int *)(&param_2->field_0x8 + local_20 * 0xc);
          bVar13 = false;
          if (-1 < (int)(((uVar6 - iVar1) + 0x10000) *
                         (*(int *)(&param_2->field_0x4 + local_20 * 0xc) -
                         *(int *)(&param_2->field_0x4 + iVar7 * 0xc)) +
                        (uVar5 - *(int *)(&param_2->field_0x4 + local_20 * 0xc)) *
                        (*(int *)(&param_2->field_0x8 + iVar7 * 0xc) - iVar1))) {
            bVar13 = -1 < (int)(((uVar6 - *(int *)&param_2->field_0x8) + 0x10000) *
                                (*(int *)&param_2->field_0x4 -
                                *(int *)(&param_2->field_0x4 + local_20 * 0xc)) +
                               (uVar5 - *(int *)&param_2->field_0x4) *
                               (iVar1 - *(int *)&param_2->field_0x8));
          }
        }
        if (bVar13) goto LAB_0044461e;
      }
      if (((bVar2) || (local_37 != '\0')) && ((bVar3 || (cVar12 != '\0')))) {
        if ((iVar11 + 0x10000) * iVar10 + (iVar9 + 0x10000) * iVar8 < 0) {
          bVar13 = false;
        }
        else {
          iVar8 = *(int *)(&param_2->field_0x8 + local_20 * 0xc);
          iVar9 = *(int *)(&param_2->field_0x4 + local_20 * 0xc);
          bVar13 = false;
          if (-1 < (int)(((uVar6 - iVar8) + 0x10000) *
                         (iVar9 - *(int *)(&param_2->field_0x4 + iVar7 * 0xc)) +
                        ((uVar5 - iVar9) + 0x10000) *
                        (*(int *)(&param_2->field_0x8 + iVar7 * 0xc) - iVar8))) {
            bVar13 = -1 < (int)(((uVar6 - *(int *)&param_2->field_0x8) + 0x10000) *
                                (*(int *)&param_2->field_0x4 - iVar9) +
                               ((uVar5 - *(int *)&param_2->field_0x4) + 0x10000) *
                               (iVar8 - *(int *)&param_2->field_0x8));
          }
        }
        if (bVar13) goto LAB_0044461e;
      }
    }
    else if (((bVar3) || (local_37 != '\0')) || (cVar12 != '\0')) {
      if (local_37 != '\0') goto LAB_004447b6;
      goto LAB_0044484d;
    }
    local_c = local_c + 1;
    if (1 < local_c) {
      return bVar4;
    }
  } while( true );
}
