#include "../original.h"

// 0040c920
/* Turn the 1-based face and point indices of all models into pointers */

void relocate_model_pointers(void)

{
  T_objs0_struct *poVar1;

  if (model_bank_state == '\x01') {
    poVar1 = objs0_mem;
    if (objs0_mem < obj_mem_end) {
      do {
        if (poVar1->facs0_ptr == (T_facs0_struct *)0x0) {
          poVar1->facs0_ptr = (T_facs0_struct *)0x0;
        }
        else {
          poVar1->facs0_ptr = facs0_mem + (int)&poVar1->facs0_ptr[-1].stages;
        }
        if (poVar1->facs0_ptr_end == (T_facs0_struct *)0x0) {
          poVar1->facs0_ptr_end = (T_facs0_struct *)0x0;
        }
        else {
          poVar1->facs0_ptr_end = facs0_mem + (int)&poVar1->facs0_ptr_end[-1].stages;
        }
        if (poVar1->pnts0_ptr == (T_pnts0_struct *)0x0) {
          poVar1->pnts0_ptr = (T_pnts0_struct *)0x0;
        }
        else {
          poVar1->pnts0_ptr = pnts0_mem + (int)((int)&poVar1->pnts0_ptr[-1].z + 1);
        }
        if (poVar1->pnts0_ptr_end == (T_pnts0_struct *)0x0) {
          poVar1->pnts0_ptr_end = (T_pnts0_struct *)0x0;
        }
        else {
          poVar1->pnts0_ptr_end = pnts0_mem + (int)((int)&poVar1->pnts0_ptr_end[-1].z + 1);
        }
        poVar1 = poVar1 + 1;
      } while (poVar1 < obj_mem_end);
    }
    model_bank_state = '\x02';
  }
  return;
}
