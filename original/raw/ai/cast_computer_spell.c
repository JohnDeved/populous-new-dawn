#include "../original.h"

// 004f4de0
/* Pay for and cast a computer spell */

void cast_computer_spell(T_tribe *tribe,int spell_type,ushort pos)

{
  T_person *ppVar1;
  char cVar2;
  byte bVar3;
  int iVar4;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  undefined2 local_a;
  T_position local_8;

  ppVar1 = tribe->shaman;
  if (ppVar1 != (T_person *)0x0) {
    local_a = CONCAT11((char)(ppVar1->y >> 8),(char)(ppVar1->x >> 8)) & 0xfefe;
    tribe->cast_cell = local_a;
    PART(local_a,1,1) = (byte)(pos >> 8) & 0xfe;
    local_8.x = ((pos & 0xfe) + 1) * 0x100;
    local_8.y = (PART(local_a,1,1) + 1) * 0x100;
    iVar4 = calc_point_height(local_8.x,local_8.y);
    local_8.height = (short)iVar4;
    cVar2 = spell_payment_type(spell_type,(int)tribe->index);
    if (CONCAT31(extraout_var,cVar2) == 3) {
      iVar4 = 0;
      bVar3 = get_spell_stock((int)tribe->index,spell_type);
      if (CONCAT31(extraout_var_00,bVar3) != 0) {
        set_spell_stock((int)tribe->index,spell_type,CONCAT31(extraout_var_00,bVar3) + -1);
      }
    }
    else {
      iVar4 = spell_table[spell_type].cost;
    }
    *(int *)creation_args_top = iVar4;
    *(undefined4 *)&creation_args_top->field_0x4 = 0;
    creation_args_top->unit_ptr = (T_object *)0x0;
    *(undefined4 *)&creation_args_top->field_0xc = 0;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    create_object(0xb,(byte)spell_type,tribe->index,&local_8);
    tribe->spell_delay = game_state.computer_attributes[tribe->index][0x2b];
  }
  return;
}
