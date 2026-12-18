import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly services = [
    {
      title: 'Bolos confeitados',
      description: 'Bolos sob encomenda, montados e decorados para a sua comemoração.',
    },
    {
      title: 'Sobremesas',
      description: 'Sobremesas artesanais para completar a mesa ou presentear.',
    },
    {
      title: 'Doces',
      description: 'Docinhos tradicionais e especiais, feitos um a um.',
    },
    {
      title: 'Serviços em eventos',
      description: 'Confeitaria e panificação para festas e eventos sob encomenda.',
    },
  ];
}
