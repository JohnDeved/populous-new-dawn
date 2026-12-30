#include "../original.h"

// 004a39c0
/* Damage a fighter by his opponent's strength, and optionally the opponent too; count deaths */

void melee_damage(T_person *person,T_person *person2,char param_3)

{
  int iVar1;
  int iVar2;

  iVar1 = (int)((uint)person_types[person2->model].fight_damage * (int)person2->life) /
          (int)person2->max_life;
  if (iVar1 < 0x21) {
    iVar1 = 0x20;
  }
  if ((person2->flags3 & 0x80000) != 0) {
    iVar1 = bloodlust_damage_factor * iVar1;
  }
  iVar2 = (int)((uint)person_types[person->model].fight_damage * (int)person->life) /
          (int)person->max_life;
  if (iVar2 < 0x21) {
    iVar2 = 0x20;
  }
  if ((person->flags3 & 0x80000) != 0) {
    iVar2 = bloodlust_damage_factor * iVar2;
  }
  damage_person(person,person2->tribe,iVar1,'\x01');
  if (param_3 == '\0') {
    damage_person(person2,person->tribe,iVar2,'\x01');
    if (person2->life < 1) {
      add_tribe_statistic(person2->tribe,1,1);
      credit_attack_kill((T_building *)person,(T_object *)person2);
    }
  }
  if (person->life < 1) {
    add_tribe_statistic(person->tribe,1,1);
    credit_attack_kill((T_building *)person2,(T_object *)person);
  }
  return;
}
