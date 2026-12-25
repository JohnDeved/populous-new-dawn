#include "../original.h"

// 00586074
/* Angle of a 2D vector by octant lookup */

ulonglong calc_angle(int param_1,int param_2)

{
  ulonglong uVar1;
  uint uVar2;
  uint in_EDX;

  if ((param_1 == 0) && (param_2 == 0)) {
    return (ulonglong)in_EDX << 0x20;
  }
  if (-1 < param_1) {
    if (param_2 < 0) {
      if (param_1 < -param_2) {
        uVar1 = (ulonglong)(uint)(param_1 << 8) / (ulonglong)(uint)-param_2;
        return CONCAT44(in_EDX,CONCAT22((short)(uVar1 >> 0x10),
                                        *(undefined2 *)((uint8_t *)&DAT_005861b4 + (int)uVar1 * 2))) &
               0xffffffffffff07ff;
      }
      uVar1 = (ulonglong)(uint)(param_2 * -0x100) / (ulonglong)(uint)param_1;
      return CONCAT44(in_EDX,CONCAT22((short)(uVar1 >> 0x10),
                                      0x200 - *(short *)((uint8_t *)&DAT_005861b4 + (int)uVar1 * 2))) &
             0xffffffffffff07ff;
    }
    if (param_1 < param_2) {
      uVar1 = (ulonglong)(uint)(param_1 << 8) / (ulonglong)(uint)param_2;
      return CONCAT44(in_EDX,CONCAT22((short)(uVar1 >> 0x10),
                                      0x400 - *(short *)((uint8_t *)&DAT_005861b4 + (int)uVar1 * 2))) &
             0xffffffffffff07ff;
    }
    uVar1 = (ulonglong)(uint)(param_2 << 8) / (ulonglong)(uint)param_1;
    return CONCAT44(in_EDX,CONCAT22((short)(uVar1 >> 0x10),
                                    *(short *)((uint8_t *)&DAT_005861b4 + (int)uVar1 * 2) + 0x200)) &
           0xffffffffffff07ff;
  }
  uVar2 = -param_1;
  if (param_2 < 0) {
    if ((int)uVar2 < -param_2) {
      uVar1 = (ulonglong)(uint)(param_1 * -0x100) / (ulonglong)(uint)-param_2;
      return CONCAT44(in_EDX,CONCAT22((short)(uVar1 >> 0x10),
                                      0x800 - *(short *)((uint8_t *)&DAT_005861b4 + (int)uVar1 * 2))) &
             0xffffffffffff07ff;
    }
    uVar1 = (ulonglong)(uint)(param_2 * -0x100) / (ulonglong)uVar2;
    return CONCAT44(in_EDX,CONCAT22((short)(uVar1 >> 0x10),
                                    *(short *)((uint8_t *)&DAT_005861b4 + (int)uVar1 * 2) + 0x600)) &
           0xffffffffffff07ff;
  }
  if ((int)uVar2 < param_2) {
    uVar1 = (ulonglong)(uint)(param_1 * -0x100) / (ulonglong)(uint)param_2;
    return CONCAT44(in_EDX,CONCAT22((short)(uVar1 >> 0x10),
                                    *(short *)((uint8_t *)&DAT_005861b4 + (int)uVar1 * 2) + 0x400)) &
           0xffffffffffff07ff;
  }
  uVar1 = (ulonglong)(uint)(param_2 << 8) / (ulonglong)uVar2;
  return CONCAT44(in_EDX,CONCAT22((short)(uVar1 >> 0x10),
                                  0x600 - *(short *)((uint8_t *)&DAT_005861b4 + (int)uVar1 * 2))) &
         0xffffffffffff07ff;
}
