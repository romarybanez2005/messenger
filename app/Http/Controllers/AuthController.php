<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

/* Auth controller — handles user registration, login, logout, and page rendering. */
class AuthController extends Controller
{
    /* GET /login — render the login page. */
    public function showLogin()
    {
        return Inertia::render('Login');
    }

    /* GET /register — render the registration page. */
    public function showRegister()
    {
        return Inertia::render('Register');
    }

    /* POST /register — create a new user account. Validates input, hashes the password,
       optionally stores a profile image, and redirects to the login page on success. */
    public function register(Request $request)
    {
        $validated = $request->validate([
            'profile' => 'nullable|image|mimes:jpeg,png,jpg,gif|max:2048',
            'first_name' => 'required|string|max:255',
            'middle_name' => 'nullable|string|max:255',
            'last_name' => 'required|string|max:255',
            'username' => 'required|string|max:255|unique:users',
            'password' => 'required|string|min:6',
        ]);

        $validated['password'] = Hash::make($validated['password']);

        if ($request->hasFile('profile')) {
            $path = $request->file('profile')->store('profiles', 'public');
            $validated['profile'] = '/storage/' . $path;
        }

        User::create($validated);

        return redirect()->route('login')->with('success', 'Account created successfully. Please login.');
    }

    /* POST /login — authenticate the user with credentials. Regenerates the session on success
       and redirects to the messenger, or returns with validation errors on failure. */
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'username' => 'required|string',
            'password' => 'required|string',
        ]);

        if (Auth::attempt($credentials)) {
            $request->session()->regenerate();

            return redirect()->intended(route('messenger'));
        }

        return back()->withErrors([
            'username' => 'The provided credentials do not match our records.',
        ]);
    }

    /* POST /logout — log the user out, invalidate the session, and redirect to login. */
    public function logout(Request $request)
    {
        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
