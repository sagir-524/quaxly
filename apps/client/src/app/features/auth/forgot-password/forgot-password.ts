import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';

/** Placeholder until the API supports self-service password reset. */
@Component({
  selector: 'app-forgot-password',
  imports: [RouterLink, HlmButtonImports, HlmCardImports],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css',
})
export class ForgotPassword {}
